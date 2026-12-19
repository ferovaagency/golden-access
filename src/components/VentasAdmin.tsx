import { todayLocal } from '../lib/localDate';
import React, { useState, useEffect } from 'react';
import { Venta, Cliente, Servicio, Config } from '../types';
import { convertToCop } from '../lib/calculations';
import { calculatePaymentFees } from '../lib/paymentFees';
import { inPeriod, type Period } from '../lib/period';
import { repartirAdelanto } from '../lib/invoiceLines';
import { listPaymentGateways, type PaymentGateway } from '../lib/paymentGatewaysService';
import { listAccounts, type FinanceAccount } from '../lib/accountsService';
import { CsvPagoImportado, parsePagosCsv } from '../lib/csvImportExport';
import { usePersistentState, clearDraftNamespace } from '../lib/usePersistentState';
import { useToast } from './ui/toast';
import { InlineDeleteConfirm } from './ui/InlineDeleteConfirm';
import { useTr } from '../i18n/locale';
import {
  Download,
  Upload,
  Search,
  Edit2
} from 'lucide-react';

interface VentasAdminProps {
  userId: string;
  ventas: Venta[];
  clientes: Cliente[];
  servicios: Servicio[];
  config: Config;
  onSaveVentas: (updated: Venta[]) => Promise<void>;
  /** Periodo elegido en la cabecera. Recorta lo que se LISTA, no lo que se guarda. */
  period: Period;
  formatCop: (val: number) => string;
  formatUsd: (val: number) => string;
}

export default function VentasAdmin({
  userId,
  ventas,
  clientes,
  servicios,
  config,
  onSaveVentas,
  period,
  formatCop,
  formatUsd
}: VentasAdminProps) {
  const tr = useTr();
  const { error: toastErr, success: toastSuccess } = useToast();
  // Form states
  // Borrador persistente (N1: no perder lo escrito al cambiar de pestaña).
  const [fecha, setFecha] = usePersistentState('ventas.fecha', todayLocal());
  const [clienteId, setClienteId] = usePersistentState('ventas.clienteId', '');
  const [servicioId, setServicioId] = usePersistentState('ventas.servicioId', '');
  const [cantidad, setCantidad] = usePersistentState('ventas.cantidad', 1);
  const [precioVentaUnitario, setPrecioVentaUnitario] = usePersistentState('ventas.precioVentaUnitario', 0);
  const [costoUnitario, setCostoUnitario] = usePersistentState('ventas.costoUnitario', 0);
  const [moneda, setMoneda] = usePersistentState<'COP' | 'USD'>('ventas.moneda', 'COP');
  const [adelanto, setAdelanto] = usePersistentState('ventas.adelanto', 0);
  const [notas, setNotas] = usePersistentState('ventas.notas', '');
  const [pasarelaPago, setPasarelaPago] = usePersistentState('ventas.pasarelaPago', '');
  const [comisionPasarelaPct, setComisionPasarelaPct] = usePersistentState('ventas.comisionPasarelaPct', 0);
  const [comisionPasarelaFija, setComisionPasarelaFija] = usePersistentState('ventas.comisionPasarelaFija', 0);
  const [comisionRetiro, setComisionRetiro] = usePersistentState('ventas.comisionRetiro', 0);
  const [trmConversion, setTrmConversion] = usePersistentState<number | ''>('ventas.trmConversion', '');
  const [ivaVenta, setIvaVenta] = usePersistentState<number | ''>('ventas.iva', '');
  const [retencionVenta, setRetencionVenta] = usePersistentState<number | ''>('ventas.retencion', '');
  // Catálogo de pasarelas del usuario: elegir una copia sus comisiones a esta
  // venta y las deja editables (un cliente puede tener una tarifa distinta).
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [manualGateway, setManualGateway] = usePersistentState('ventas.manualGateway', false);
  useEffect(() => { void listPaymentGateways(userId).then(setGateways).catch(() => setGateways([])); }, [userId]);
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  useEffect(() => { void listAccounts(userId).then(setAccounts).catch(() => setAccounts([])); }, [userId]);
  const [accountId, setAccountId] = usePersistentState('ventas.accountId', '');

  const applyGateway = (nombre: string) => {
    setPasarelaPago(nombre);
    const found = gateways.find((g) => g.nombre === nombre);
    if (!found) return;
    // Los importes fijos de la pasarela están en SU moneda (found.moneda). La
    // venta los guarda en la moneda de la venta, así que hay que convertirlos:
    // ej. PayPal $0.30 USD en una venta COP => ~1.200 COP, no 0.30 COP.
    const effectiveTrm = (typeof trmConversion === 'number' && trmConversion > 0) ? trmConversion : config.trm;
    const toSaleCurrency = (amount: number) => {
      if (!amount || found.moneda === moneda) return amount;
      if (found.moneda === 'USD' && moneda === 'COP') return amount * effectiveTrm;
      if (found.moneda === 'COP' && moneda === 'USD') return effectiveTrm ? amount / effectiveTrm : amount;
      return amount;
    };
    setComisionPasarelaPct(found.comision_porcentaje); // el % es independiente de la moneda
    setComisionPasarelaFija(toSaleCurrency(found.comision_fija));
    setComisionRetiro(toSaleCurrency(found.comision_retiro));
  };
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingVentaId, setEditingVentaId] = usePersistentState<string | null>('ventas.editingVentaId', null);

  const [activeAbonos, setActiveAbonos] = useState<any[]>([]);
  const [newAbonoMonto, setNewAbonoMonto] = useState<number | ''>('');
  const [newAbonoFecha, setNewAbonoFecha] = useState(todayLocal());
  const [newAbonoNotas, setNewAbonoNotas] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [pagosPreview, setPagosPreview] = useState<CsvPagoImportado[]>([]);
  const [pagosAvisos, setPagosAvisos] = useState<string[]>([]);
  const [importingPagos, setImportingPagos] = useState(false);

  // Set defaults
  useEffect(() => {
    if (clientes.length > 0 && !clienteId && !editingVentaId) {
      const defaultClient = clientes.find(c => c.activo) || clientes[0];
      handleClientChange(defaultClient.id);
    }
  }, [clientes]);

  useEffect(() => {
    if (servicios.length > 0 && !servicioId && !editingVentaId) {
      handleServiceChange(servicios[0].id);
    }
  }, [servicios]);

  const handleClientChange = (cId: string) => {
    setClienteId(cId);
    const cli = clientes.find(c => c.id === cId);
    if (cli) {
      const realMoneda = cli.tipo === 'Internacional' ? 'USD' : 'COP';
      setMoneda(realMoneda);
    }
  };

  // --- Factura con varios ítems -------------------------------------------
  //
  // Cada ítem es una línea de venta con su propio precio y COSTO, y todas
  // comparten `numero_factura`. Así una factura de tres productos son tres
  // líneas que se suman, y la rentabilidad por producto sigue siendo real.
  // Catálogo filtrado por lo que se está vendiendo. Si el negocio sólo tiene
  // servicios (o sólo productos) el conmutador ni aparece: sería una decisión
  // sin alternativa.
  const hayDeLosDos = servicios.some((s) => s.tipo === 'producto') && servicios.some((s) => (s.tipo ?? 'servicio') === 'servicio');
  const [catalogoTipo, setCatalogoTipo] = useState<'producto' | 'servicio'>(
    servicios.some((s) => s.tipo === 'producto') && !servicios.some((s) => (s.tipo ?? 'servicio') === 'servicio') ? 'producto' : 'servicio',
  );
  const catalogoVisible = hayDeLosDos ? servicios.filter((s) => (s.tipo ?? 'servicio') === catalogoTipo) : servicios;

  interface ItemFactura { servicioId: string; cantidad: number; precio: number; costo: number }
  const [itemsExtra, setItemsExtra] = useState<ItemFactura[]>([]);
  const [numeroFacturaManual, setNumeroFacturaManual] = useState('');

  const agregarItem = () => {
    const primero = servicios[0];
    setItemsExtra((prev) => [...prev, {
      servicioId: primero?.id || '',
      cantidad: 1,
      precio: primero?.precio_habitual ?? 0,
      costo: primero?.costo_unitario ?? 0,
    }]);
  };

  const cambiarItem = (idx: number, patch: Partial<ItemFactura>) => {
    setItemsExtra((prev) => prev.map((it, i) => {
      if (i !== idx) return it;
      const next = { ...it, ...patch };
      // Al cambiar de producto se traen su costo y su precio habitual, igual
      // que hace el formulario principal.
      if (patch.servicioId !== undefined) {
        const srv = servicios.find((s) => s.id === patch.servicioId);
        if (srv) { next.costo = srv.costo_unitario; next.precio = srv.precio_habitual ?? next.precio; }
      }
      return next;
    }));
  };

  const quitarItem = (idx: number) => setItemsExtra((prev) => prev.filter((_, i) => i !== idx));

  const handleServiceChange = (sId: string) => {
    setServicioId(sId);
    const srv = servicios.find(s => s.id === sId);
    if (srv) {
      setCostoUnitario(srv.costo_unitario);
    }
  };

  // Resolve active chosen client & service details
  const selectedClient = clientes.find(c => c.id === clienteId);
  const selectedService = servicios.find(s => s.id === servicioId);

  // Auto-derived type and declarante
  const tipoCliente = selectedClient ? selectedClient.tipo : 'Nacional';
  const esDeclarante = selectedClient ? selectedClient.declarante : true;

  // Live Calculations for Preview & Save
  const totalPactadoOriginal = precioVentaUnitario * cantidad;
  const isInt = tipoCliente === 'Internacional';
  
  // ReteFuente estimation
  const totalPactadoCop = convertToCop(totalPactadoOriginal, moneda, config.trm);
  const baseMinimaRetencionCop = config.retencion_servicio_min_uvt * config.uvt;
  
  let rateRentencion = 0;
  if (!isInt && totalPactadoCop >= baseMinimaRetencionCop) {
    rateRentencion = esDeclarante ? config.tarifa_ret_declarante : config.tarifa_ret_no_declarante;
  }
  
  const retencionCop = totalPactadoCop * rateRentencion;
  const retencionOriginalMoneda = retencionCop / (moneda === 'USD' ? config.trm : 1);
  const netoQueEntra = totalPactadoOriginal - retencionOriginalMoneda;
  const gatewayPreview = calculatePaymentFees({ cantidad, precio_venta_unitario: precioVentaUnitario, moneda, comision_pasarela_porcentaje: comisionPasarelaPct, comision_pasarela_fija: comisionPasarelaFija, comision_retiro: comisionRetiro, trm_conversion: trmConversion === '' ? undefined : trmConversion }, config.trm);
  const netoFinalOrigen = Math.max(0, gatewayPreview.netoOrigen - retencionOriginalMoneda);

  const handleStartEdit = (v: Venta) => {
    setEditingVentaId(v.id);
    setFecha(v.fecha);
    setClienteId(v.cliente_id);
    setServicioId(v.servicio_id);
    setCantidad(v.cantidad);
    setPrecioVentaUnitario(v.precio_venta_unitario);
    setCostoUnitario(v.costo_unitario);
    setMoneda(v.moneda);
    setAdelanto(v.adelanto);
    setNotas(v.notas || '');
    setPasarelaPago(v.pasarela_pago || '');
    // Si la venta tiene un medio que ya no está en el catálogo, se edita a mano.
    setManualGateway(Boolean(v.pasarela_pago) && !gateways.some((g) => g.nombre === v.pasarela_pago));
    setComisionPasarelaPct(v.comision_pasarela_porcentaje || 0);
    setComisionPasarelaFija(v.comision_pasarela_fija || 0);
    setComisionRetiro(v.comision_retiro || 0);
    setTrmConversion(v.trm_conversion || '');
    setIvaVenta(v.iva ?? '');
    setRetencionVenta(v.retencion ?? '');
    setAccountId(v.account_id || '');
    setActiveAbonos(v.abonos || []);
    setNewAbonoMonto('');
    setNewAbonoNotas('');
  };

  const handleCancelEdit = () => {
    setEditingVentaId(null);
    setFecha(todayLocal());
    const cleanActiveList = clientes.filter(c => c.activo);
    if (cleanActiveList.length > 0) {
      handleClientChange(cleanActiveList[0].id);
    } else {
      setClienteId('');
    }
    if (servicios.length > 0) {
      handleServiceChange(servicios[0].id);
    } else {
      setServicioId('');
    }
    setCantidad(1);
    setPrecioVentaUnitario(0);
    setAdelanto(0);
    setNotas('');
    setPasarelaPago('');
    setManualGateway(false);
    setComisionPasarelaPct(0);
    setComisionPasarelaFija(0);
    setComisionRetiro(0);
    setTrmConversion('');
    setActiveAbonos([]);
    setNewAbonoMonto('');
    setNewAbonoNotas('');
    setIvaVenta('');
    setRetencionVenta('');
    setAccountId('');
    clearDraftNamespace('ventas.');
  };

  const handleAddAbonoItem = () => {
    if (!newAbonoMonto || Number(newAbonoMonto) <= 0) {
      toastErr(tr('Por favor introduce un monto de abono mayor a 0.', 'Please enter a payment amount greater than 0.'));
      return;
    }
    const item = {
      fecha: newAbonoFecha,
      monto: Number(newAbonoMonto),
      notas: newAbonoNotas.trim() || tr('Abono recibido', 'Payment received')
    };
    const updated = [...activeAbonos, item];
    setActiveAbonos(updated);
    
    // Recalculate and update general adelanto state
    const newSum = updated.reduce((s, it) => s + it.monto, 0);
    setAdelanto(newSum);
    
    setNewAbonoMonto('');
    setNewAbonoNotas('');
  };

  const handleRemoveAbono = (idxToRemove: number) => {
    const updated = activeAbonos.filter((_, idx) => idx !== idxToRemove);
    setActiveAbonos(updated);
    const newSum = updated.reduce((s, it) => s + it.monto, 0);
    setAdelanto(newSum);
  };

  // Save Sale Handler
  const handleAddVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId || !servicioId) {
      toastErr(tr('Por favor selecciona un cliente y un servicio válidos.', 'Please select a valid client and service.'));
      return;
    }
    if (!(Number(precioVentaUnitario) > 0) || !(Number(cantidad) > 0)) {
      toastErr(tr('Escribe el precio y la cantidad de la venta antes de registrarla (deben ser mayores que cero).', 'Enter the sale price and quantity before saving it (they must be greater than zero).'));
      return;
    }


    if (editingVentaId) {
      const updated = ventas.map(v => {
        if (v.id === editingVentaId) {
          const totalOriginal = precioVentaUnitario * cantidad;
          const currentClient = clientes.find(c => c.id === clienteId);
          const currentService = servicios.find(s => s.id === servicioId);
          return {
            ...v,
            fecha,
            cliente_id: clienteId,
            cliente_nombre: currentClient?.nombre || tr('Cliente', 'Client'),
            servicio_id: servicioId,
            servicio_nombre: currentService?.nombre || tr('Servicio', 'Service'),
            cantidad: Number(cantidad),
            precio_venta_unitario: Number(precioVentaUnitario),
            costo_unitario: Number(costoUnitario),
            moneda,
            tipo: currentClient ? currentClient.tipo : 'Nacional',
            adelanto: Number(adelanto),
            estado_pago: Number(adelanto) >= totalOriginal ? 'Pagado' : (Number(adelanto) > 0 ? 'Adelanto' : 'Pendiente') as 'Pagado' | 'Adelanto' | 'Pendiente',
            notas,
            abonos: activeAbonos,
            pasarela_pago: pasarelaPago.trim() || undefined,
            comision_pasarela_porcentaje: Number(comisionPasarelaPct),
            comision_pasarela_fija: Number(comisionPasarelaFija),
            comision_retiro: Number(comisionRetiro),
            trm_conversion: moneda === 'USD' && trmConversion !== '' ? Number(trmConversion) : undefined,
            iva: ivaVenta === '' ? 0 : Number(ivaVenta),
            retencion: retencionVenta === '' ? 0 : Number(retencionVenta),
            account_id: accountId || null,
          };
        }
        return v;
      });
      await onSaveVentas(updated);
      handleCancelEdit();
    } else {
      const initialAbonos = Number(adelanto) > 0 ? [{ fecha, monto: Number(adelanto), notas: tr('Adelanto inicial', 'Initial advance') }] : [];
      const newVenta: Venta = {
        id: `v_${Date.now().toString().slice(-6)}`,
        fecha,
        cliente_id: clienteId,
        cliente_nombre: selectedClient?.nombre || tr('Clientes', 'Clients'),
        servicio_id: servicioId,
        servicio_nombre: selectedService?.nombre || tr('Servicio', 'Service'),
        cantidad: Number(cantidad),
        precio_venta_unitario: Number(precioVentaUnitario),
        costo_unitario: Number(costoUnitario),
        moneda,
        tipo: tipoCliente,
        adelanto: Number(adelanto),
        estado_pago: Number(adelanto) >= totalPactadoOriginal ? 'Pagado' : (Number(adelanto) > 0 ? 'Adelanto' : 'Pendiente'),
        notas,
        abonos: initialAbonos,
        pasarela_pago: pasarelaPago.trim() || undefined,
        comision_pasarela_porcentaje: Number(comisionPasarelaPct),
        comision_pasarela_fija: Number(comisionPasarelaFija),
        comision_retiro: Number(comisionRetiro),
        trm_conversion: moneda === 'USD' && trmConversion !== '' ? Number(trmConversion) : undefined,
        iva: ivaVenta === '' ? 0 : Number(ivaVenta),
        retencion: retencionVenta === '' ? 0 : Number(retencionVenta),
        account_id: accountId || null,
      };

      // Con ítems extra, la venta pasa a ser una FACTURA: varias líneas unidas
      // por `numero_factura`. El adelanto se reparte entre las líneas en orden
      // hasta agotarse — si se cargara entero en la primera, cuentas por cobrar
      // vería una línea pagada y el resto pendientes aunque la factura esté
      // saldada. Los importes de una sola vez (IVA, retención y comisiones de
      // la pasarela) se quedan en la primera línea para no contarlos dos veces.
      const lineasExtra = itemsExtra.filter((it) => it.servicioId && it.cantidad > 0);
      let ventasNuevas: Venta[] = [newVenta];

      if (lineasExtra.length) {
        const numeroFactura = numeroFacturaManual.trim() || `F-${Date.now().toString().slice(-6)}`;
        const totales = [
          Number(precioVentaUnitario) * Number(cantidad),
          ...lineasExtra.map((it) => it.precio * it.cantidad),
        ];
        const reparto = repartirAdelanto(totales, Number(adelanto));
        const conAbonos = (i: number) => ({
          adelanto: reparto[i].adelanto,
          estado_pago: reparto[i].estado_pago as Venta['estado_pago'],
          abonos: reparto[i].adelanto > 0 ? [{ fecha, monto: reparto[i].adelanto, notas: tr('Adelanto inicial', 'Initial advance') }] : [],
        });

        ventasNuevas = [{ ...newVenta, ...conAbonos(0), numero_factura: numeroFactura }];

        lineasExtra.forEach((it, idx) => {
          const srv = servicios.find((s) => s.id === it.servicioId);
          const pago = conAbonos(idx + 1);
          ventasNuevas.push({
            ...newVenta,
            id: `v_${Date.now().toString().slice(-6)}_${idx + 1}`,
            numero_factura: numeroFactura,
            servicio_id: it.servicioId,
            servicio_nombre: srv?.nombre || tr('Ítem', 'Item'),
            cantidad: it.cantidad,
            precio_venta_unitario: it.precio,
            costo_unitario: it.costo,
            ...pago,
            // Sólo en la primera línea: si no, se cobrarían tantas veces como ítems.
            iva: 0,
            retencion: 0,
            comision_pasarela_porcentaje: 0,
            comision_pasarela_fija: 0,
            comision_retiro: 0,
            notas: '',
          });
        });
      }

      const updated = [...ventasNuevas, ...ventas];
      await onSaveVentas(updated);
      setItemsExtra([]);
      setNumeroFacturaManual('');

      // Reset simple form bits
      setCantidad(1);
      setPrecioVentaUnitario(0);
      setAdelanto(0);
      setNotas('');
      setComisionPasarelaPct(0);
      setComisionPasarelaFija(0);
      setComisionRetiro(0);
      setTrmConversion('');
      setIvaVenta('');
      setRetencionVenta('');
      setAccountId('');
    }
  };

  const handleDelete = async (id: string) => {
    const updated = ventas.filter(v => v.id !== id);
    await onSaveVentas(updated);
    if (editingVentaId === id) {
      handleCancelEdit();
    }
    setConfirmDeleteId(null);
  };

  // Helper inside loop for history layout
  const calculateLoopRetention = (v: Venta) => {
    if (v.tipo === 'Internacional') return 0;
    const totalV = v.precio_venta_unitario * v.cantidad;
    const valCop = convertToCop(totalV, v.moneda, config.trm);
    if (valCop >= (config.retencion_servicio_min_uvt * config.uvt)) {
      // Find client
      const c = clientes.find(item => item.id === v.cliente_id);
      const isDec = c ? c.declarante : true;
      const rate = isDec ? config.tarifa_ret_declarante : config.tarifa_ret_no_declarante;
      return totalV * rate;
    }
    return 0;
  };

  // CSV Export
  const handleExportCSV = () => {
    const csvHeaders = [
      'ID', 'Fecha', 'Cliente', 'Tipo Cliente', 'Servicio', 'Cantidad', 
      'Precio Unitario', 'Moneda', 'Adelanto', 'Retención', 'Total Neto Entra', 'Notas'
    ];
    
    const rows = ventas.map(v => {
      const totalV = v.precio_venta_unitario * v.cantidad;
      const loopRet = calculateLoopRetention(v);
      const loopNet = totalV - loopRet;

      return [
        v.id,
        v.fecha,
        `"${v.cliente_nombre.replace(/"/g, '""')}"`,
        v.tipo,
        `"${v.servicio_nombre.replace(/"/g, '""')}"`,
        v.cantidad,
        v.precio_venta_unitario,
        v.moneda,
        v.adelanto,
        loopRet,
        loopNet,
        `"${(v.notas || '').replace(/"/g, '""')}"`
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + [csvHeaders.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Ferova_Libro_Ventas_${todayLocal()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const normalizar = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

  const encontrarVentaParaPago = (pago: CsvPagoImportado) => {
    const cliente = normalizar(pago.cliente);
    if (!cliente) return null;
    let candidatas = ventas.filter((venta) => normalizar(venta.cliente_nombre) === cliente && venta.moneda === pago.moneda);
    if (pago.servicio) {
      const porServicio = candidatas.filter((venta) => normalizar(venta.servicio_nombre) === normalizar(pago.servicio || ''));
      if (porServicio.length) candidatas = porServicio;
    }
    const pendientes = candidatas.filter((venta) => venta.estado_pago !== 'Pagado' && venta.adelanto < venta.precio_venta_unitario * venta.cantidad);
    if (pendientes.length === 1) return pendientes[0];
    return candidatas.length === 1 ? candidatas[0] : null;
  };

  const handlePagosFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const result = parsePagosCsv(await file.text());
      if (!result.pagos.length) throw new Error(tr('No encontré cobros válidos en el archivo.', 'I could not find any valid payments in the file.'));
      setPagosPreview(result.pagos);
      setPagosAvisos(result.avisos);
    } catch (err) {
      toastErr(err instanceof Error ? err.message : tr('No fue posible interpretar el archivo.', 'The file could not be read.'));
    }
  };

  const handleImportPagos = async () => {
    const aplicables = pagosPreview.filter((pago) => encontrarVentaParaPago(pago));
    if (!aplicables.length) {
      toastErr(tr('No hay cobros que se puedan asociar con seguridad. Revisa cliente, moneda y servicio en el archivo.', 'No payments can be matched with confidence. Check the client, currency and service in the file.'));
      return;
    }
    setImportingPagos(true);
    try {
      let agregados = 0;
      const updated = ventas.map((venta) => {
        const paraVenta = aplicables.filter((pago) => encontrarVentaParaPago(pago)?.id === venta.id);
        if (!paraVenta.length) return venta;
        const existentes = venta.abonos || [];
        const nuevos = paraVenta.filter((pago) => {
          const marker = pago.referencia ? `CSV:${pago.referencia}` : `CSV:fila-${pago.fila}`;
          return !existentes.some((abono) => (abono.notas || '').includes(marker));
        }).map((pago) => {
          agregados++;
          const marker = pago.referencia ? `CSV:${pago.referencia}` : `CSV:fila-${pago.fila}`;
          return { fecha: pago.fecha, monto: pago.monto, notas: `${tr('Importado CSV', 'Imported from CSV')} · ${marker}${pago.notas ? ` · ${pago.notas}` : ''}` };
        });
        if (!nuevos.length) return venta;
        const abonos = [...existentes, ...nuevos];
        const adelantoImportado = abonos.reduce((total, abono) => total + abono.monto, 0);
        const totalVenta = venta.precio_venta_unitario * venta.cantidad;
        return { ...venta, abonos, adelanto: adelantoImportado, estado_pago: adelantoImportado >= totalVenta ? 'Pagado' as const : 'Adelanto' as const };
      });
      if (!agregados) {
        toastErr(tr('Esos cobros ya estaban importados; no se duplicó ningún dato.', 'Those payments were already imported; nothing was duplicated.'));
        return;
      }
      await onSaveVentas(updated);
      setPagosPreview([]);
      setPagosAvisos([]);
      toastSuccess(tr(`${agregados} cobro${agregados === 1 ? '' : 's'} agregado${agregados === 1 ? '' : 's'} sin reemplazar ventas existentes.`, `${agregados} payment${agregados === 1 ? '' : 's'} added without replacing existing sales.`));
    } catch (err) {
      toastErr(err instanceof Error ? err.message : tr('No fue posible guardar los cobros.', 'The payments could not be saved.'));
    } finally {
      setImportingPagos(false);
    }
  };

  // Feed filtration
  // El periodo recorta LO QUE SE MUESTRA, nunca `ventas`: esa lista completa es
  // la que se manda a guardar, y filtrarla en origen borraría de la base todas
  // las ventas fuera del periodo elegido.
  const filteredVentas = ventas.filter(v =>
    inPeriod(v.fecha, period) && (
      v.cliente_nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.servicio_nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.id.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );
  const ocultasPorPeriodo = ventas.length - ventas.filter((v) => inPeriod(v.fecha, period)).length;

  return (
    <div className="space-y-8 animate-fade-in text-slate-900">
      
      {/* Visual Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-display font-medium text-blue-600">{tr('Registro de Ingresos (Ventas y Abonos)', 'Income log (Sales and Payments)')}</h2>
          <p className="text-xs text-slate-500 font-mono mt-1">{tr('Libro de cobranza, cobros anticipados, abonos y saldos de tus clientes', 'Collections ledger, advance payments, partial payments and balances of your clients')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="bg-white/[0.03] hover:bg-white/[0.08] transition px-4 py-2 text-xs font-mono tracking-wider font-semibold text-blue-600 border border-slate-200 rounded-lg flex items-center gap-2 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> {tr('Importar cobros CSV', 'Import payments CSV')}
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handlePagosFile} />
          </label>
          <button
            onClick={handleExportCSV}
            className="bg-white/[0.03] hover:bg-white/[0.08] transition px-4 py-2 text-xs font-mono tracking-wider font-semibold text-blue-600 border border-slate-200 rounded-lg flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" /> {tr('Exportar CSV', 'Export CSV')}
          </button>
        </div>
      </div>

      {pagosPreview.length > 0 && (() => {
        const asociables = pagosPreview.filter((pago) => encontrarVentaParaPago(pago)).length;
        return (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-slate-900">{tr(`Vista previa: ${pagosPreview.length} cobros leídos; ${asociables} se pueden agregar.`, `Preview: ${pagosPreview.length} payments read; ${asociables} can be added.`)}</p>
                <p className="mt-1 text-xs">{tr('Reconoce encabezados comunes (fecha, monto/valor, cliente, servicio, referencia). Solo agrega abonos a una venta identificada de forma única; no reemplaza nada ni duplica referencias.', 'Recognizes common headers (date, amount/value, client, service, reference). It only adds payments to a uniquely identified sale; it replaces nothing and does not duplicate references.')}</p>
              </div>
              <button type="button" disabled={importingPagos || asociables === 0} onClick={handleImportPagos} className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                {importingPagos ? tr('Guardando…', 'Saving…') : tr(`Agregar ${asociables} cobros`, `Add ${asociables} payments`)}
              </button>
            </div>
            {(pagosAvisos.length > 0 || asociables < pagosPreview.length) && <p className="mt-3 text-xs text-amber-700">{pagosAvisos.slice(0, 2).join(' ')} {asociables < pagosPreview.length ? tr(`${pagosPreview.length - asociables} fila(s) quedaron para revisión porque no coincidieron de forma única.`, `${pagosPreview.length - asociables} row(s) were left for review because they did not match uniquely.`) : ''}</p>}
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Form Container */}
        <form onSubmit={handleAddVenta} className="lg:col-span-4 bg-white border border-slate-200 pb-6 rounded-lg overflow-hidden space-y-4">
          <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4">
            <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
              {editingVentaId ? tr('Editar Transacción / Abonos', 'Edit transaction / payments') : tr('Nueva Transacción', 'New transaction')}
            </h3>
          </div>

          <div className="px-5 space-y-4 text-xs font-sans">
            {clientes.length === 0 ? (
              <div className="bg-rose-600/10 border border-rose-300/30 p-4 rounded text-rose-600 leading-relaxed">
                {tr('No hay clientes registrados en este momento. Registra clientes en la pestaña de Clientes antes de iniciar la facturación.', 'There are no clients registered right now. Add clients in the Clients tab before you start invoicing.')}
              </div>
            ) : null}

            {/* Fecha */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Fecha de Venta', 'Sale date')}</label>
              <input 
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none focus:border-blue-300"
              />
            </div>

            {/* Cliente */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Cliente', 'Client')}</label>
              <select 
                value={clienteId}
                onChange={(e) => handleClientChange(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              >
                <option value="" disabled>{tr('Selecciona cliente...', 'Select client...')}</option>
                {clientes.map((c, idx) => (
                  <option key={`${c.id || 'cli'}-${idx}`} value={c.id} className="bg-white">
                    {c.nombre} ({c.tipo === 'Internacional' ? tr('Internacional', 'International') : tr('Nacional', 'Domestic')}){!c.activo ? ` - [${tr('De Baja/Inactivo', 'Inactive')}]` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Qué se vende: producto o servicio. El catálogo es el mismo, pero
                filtrarlo evita tener que buscar un producto entre servicios —y
                al revés— en negocios que venden las dos cosas. */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">
                {catalogoTipo === 'producto' ? tr('Producto', 'Product') : tr('Servicio', 'Service')}
              </label>
              {hayDeLosDos && (
                <div className="mb-1.5 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {([['servicio', tr('Servicios', 'Services')], ['producto', tr('Productos', 'Products')]] as const).map(([valor, etiqueta]) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setCatalogoTipo(valor)}
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${catalogoTipo === valor ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                      {etiqueta}
                    </button>
                  ))}
                </div>
              )}
              <select
                value={servicioId}
                onChange={(e) => handleServiceChange(e.target.value)}
                required
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none focus:border-blue-300"
              >
                <option value="" disabled>{catalogoTipo === 'producto' ? tr('Selecciona producto…', 'Select product…') : tr('Selecciona servicio…', 'Select service…')}</option>
                {catalogoVisible.map((s, idx) => (
                  <option key={`${s.id || 'srv'}-${idx}`} value={s.id} className="bg-white">{s.nombre}</option>
                ))}
              </select>
              {catalogoVisible.length === 0 && (
                <p className="mt-1 text-[10px] text-amber-700">
                  {catalogoTipo === 'producto' ? tr('No hay productos en el catálogo.', 'There are no products in the catalog.') : tr('No hay servicios en el catálogo.', 'There are no services in the catalog.')} {tr('Créalos en la pestaña Servicios.', 'Create them in the Services tab.')}
                </p>
              )}
            </div>

            {/* Cantidad y Precio Unitario */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Cantidad', 'Quantity')}</label>
                <input 
                  type="number"
                  min="1"
                  value={cantidad}
                  onChange={(e) => setCantidad(Number(e.target.value))}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('P. Unitario', 'Unit price')} ({moneda})</label>
                <input 
                  type="number"
                  min="0"
                  value={precioVentaUnitario}
                  onChange={(e) => setPrecioVentaUnitario(Number(e.target.value))}
                  required
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                />
              </div>
            </div>

            {/* Más ítems en la misma factura. Sólo al crear: editando se toca
                una línea a la vez, que es lo que la persona espera. */}
            {!editingVentaId && (
              <div className="rounded border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {tr('Más ítems en esta factura', 'More items on this invoice')}
                  </span>
                  {itemsExtra.length > 0 && (
                    <input
                      value={numeroFacturaManual}
                      onChange={(e) => setNumeroFacturaManual(e.target.value)}
                      placeholder={tr('N.º de factura (opcional)', 'Invoice no. (optional)')}
                      className="ml-auto w-40 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px]"
                    />
                  )}
                </div>

                {itemsExtra.map((it, idx) => {
                  const totalItem = (it.precio || 0) * (it.cantidad || 0);
                  return (
                    <div key={idx} className="mb-2 rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-[10px] font-bold text-slate-500">
                          {idx + 2}
                        </span>
                        <select
                          value={it.servicioId}
                          onChange={(e) => cambiarItem(idx, { servicioId: e.target.value })}
                          aria-label={tr(`Qué se vende en el ítem ${idx + 2}`, `What is sold in item ${idx + 2}`)}
                          className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs"
                        >
                          {catalogoVisible.map((s, i) => <option key={`${s.id}-${i}`} value={s.id}>{s.nombre}</option>)}
                        </select>
                        <button
                          type="button" onClick={() => quitarItem(idx)}
                          aria-label={tr(`Quitar ítem ${idx + 2}`, `Remove item ${idx + 2}`)} title={tr('Quitar este ítem', 'Remove this item')}
                          className="shrink-0 rounded border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          {tr('Quitar', 'Remove')}
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          {tr('Cantidad', 'Quantity')}
                          <input
                            type="number" min="1" value={it.cantidad}
                            onChange={(e) => cambiarItem(idx, { cantidad: Number(e.target.value) })}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs font-normal text-slate-900"
                          />
                        </label>
                        <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          {tr('Precio', 'Price')} ({moneda})
                          <input
                            type="number" min="0" value={it.precio}
                            onChange={(e) => cambiarItem(idx, { precio: Number(e.target.value) })}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs font-normal text-slate-900"
                          />
                        </label>
                        <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          {tr('Costo', 'Cost')} ({moneda})
                          <input
                            type="number" min="0" value={it.costo}
                            onChange={(e) => cambiarItem(idx, { costo: Number(e.target.value) })}
                            className="mt-0.5 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs font-normal text-slate-900"
                          />
                        </label>
                      </div>
                      {totalItem > 0 && (
                        <p className="mt-1.5 text-right font-mono text-[10px] text-slate-500">
                          {tr('Subtotal', 'Subtotal')} {moneda === 'USD' ? formatUsd(totalItem) : formatCop(totalItem)}
                        </p>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button" onClick={agregarItem}
                  disabled={servicios.length === 0}
                  className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-slate-300 disabled:opacity-50"
                >
                  {tr('+ Añadir ítem', '+ Add item')}
                </button>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                  {itemsExtra.length === 0
                    ? tr('Deja esto vacío para una venta de una sola línea, como siempre.', 'Leave this empty for a single-line sale, as usual.')
                    : tr('Cada ítem guarda su precio y su costo. El adelanto se reparte entre las líneas en orden, así cuentas por cobrar cuadra.', 'Each item keeps its own price and cost. The advance is split across the lines in order, so accounts receivable adds up.')}
                </p>
              </div>
            )}

            {/* Costo unitario (auto-filled) & Moneda */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Costo Unit. (COP)', 'Unit cost (COP)')}</label>
                <input 
                  type="number"
                  min="0"
                  value={costoUnitario}
                  onChange={(e) => setCostoUnitario(Number(e.target.value))}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Moneda', 'Currency')}</label>
                <input 
                  type="text"
                  readOnly
                  value={moneda}
                  className="w-full bg-white/30 text-slate-400 border border-slate-200/70 p-2.5 rounded font-mono cursor-not-allowed text-center"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[var(--ferova-line)] bg-[var(--ferova-soft)] p-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[var(--ferova-brand)]">{tr('Costos reales de recaudo', 'Real collection costs')}</p>
                <p className="mt-1 text-[10px] leading-4 text-slate-500">{tr(`¿Esta venta tuvo comisión de pasarela? Elegí cuál y se cargan sus tarifas; podés ajustarlas si este cliente tiene una distinta. Los cargos fijos y de retiro están en ${moneda}; no se mezclan monedas.`, `Did this sale have a payment gateway fee? Pick one and its rates are loaded; you can adjust them if this client has a different rate. Fixed and withdrawal fees are in ${moneda}; currencies are not mixed.`)}</p>
              </div>
              <label className="block">
                <span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('Pasarela o medio', 'Gateway or method')}</span>
                <select value={manualGateway ? '__otra' : pasarelaPago} onChange={(e) => { const value = e.target.value; if (value === '__otra') { setManualGateway(true); setPasarelaPago(''); return; } setManualGateway(false); if (value === '') { setPasarelaPago(''); setComisionPasarelaPct(0); setComisionPasarelaFija(0); setComisionRetiro(0); } else { applyGateway(value); } }} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs">
                  <option value="">{tr('Sin comisión de pasarela', 'No gateway fee')}</option>
                  {gateways.filter((g) => g.activo).map((g) => <option key={g.id} value={g.nombre}>{g.nombre} · {g.comision_porcentaje}%{g.comision_fija ? ` + ${g.comision_fija} ${g.moneda}` : ''}</option>)}
                  <option value="__otra">{tr('Otra (cargar a mano)', 'Other (enter manually)')}</option>
                </select>
                {gateways.length === 0 && <span className="mt-1 block text-[9px] text-slate-400">{tr('Define tus pasarelas en Finanzas → Seguimiento para elegirlas aquí.', 'Set up your gateways in Finance → Tracking to pick them here.')}</span>}
              </label>
              {manualGateway && <label className="block"><span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('Nombre del medio', 'Method name')}</span><input value={pasarelaPago} onChange={(e) => setPasarelaPago(e.target.value)} placeholder={tr('Banco, efectivo…', 'Bank, cash…')} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" /></label>}
              <div className="grid grid-cols-3 gap-2">
                <label><span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('Comisión %', 'Fee %')}</span><input type="number" min="0" max="100" step="0.01" value={comisionPasarelaPct} onChange={(e) => setComisionPasarelaPct(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" /></label>
                <label><span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('Fijo', 'Fixed')} ({moneda})</span><input type="number" min="0" step="0.01" value={comisionPasarelaFija} onChange={(e) => setComisionPasarelaFija(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" /></label>
                <label><span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('Retiro', 'Withdrawal')} ({moneda})</span><input type="number" min="0" step="0.01" value={comisionRetiro} onChange={(e) => setComisionRetiro(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" /></label>
              </div>
              {moneda === 'USD' && <label className="block"><span className="mb-1 block text-[9px] font-semibold uppercase text-slate-500">{tr('TRM real de conversión a COP', 'Actual TRM (exchange rate) used to convert to COP')}</span><input type="number" min="1" value={trmConversion} onChange={(e) => setTrmConversion(e.target.value === '' ? '' : Number(e.target.value))} placeholder={`${tr('General', 'General')}: ${config.trm}`} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" /></label>}
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-white p-3 ring-1 ring-slate-200">
                <div><p className="text-[9px] uppercase text-slate-400">{tr('Descuentos pasarela', 'Gateway deductions')}</p><p className="mt-1 font-mono text-sm font-bold text-amber-700">−{moneda === 'USD' ? formatUsd(gatewayPreview.totalDescuentos) : formatCop(gatewayPreview.totalDescuentos)}</p></div>
                <div><p className="text-[9px] uppercase text-slate-400">{tr('Neto real tras pasarela', 'Real net after gateway')}</p><p className="mt-1 font-mono text-sm font-bold text-emerald-700">{moneda === 'USD' ? `${formatUsd(netoFinalOrigen)} · ${formatCop(netoFinalOrigen * gatewayPreview.tasaCop)}` : formatCop(netoFinalOrigen)}</p></div>
              </div>
            </div>

            {/* Adelanto / Abonos */}
            <div className="space-y-4 p-4 bg-white/30 border border-slate-200/60 rounded-lg">
              <div className="flex items-center justify-between border-b border-slate-200/40 pb-2">
                <label className="block text-slate-500 font-bold uppercase tracking-wider font-mono text-[10px]">
                  {tr('Abonado / Pagado', 'Paid so far')} ({moneda})
                </label>
                <span className="text-emerald-400 font-mono font-bold">
                  {moneda === 'USD' ? formatUsd(adelanto) : formatCop(adelanto)}
                </span>
              </div>

              {editingVentaId ? (
                // EDITING MODE: SHOW CHRONOLOGICAL ABONOS MANAGER
                <div className="space-y-4 text-xs">
                  <div>
                    <span className="block text-slate-500 font-mono text-[9px] uppercase tracking-wider mb-2 font-bold">
                      {tr('Historial de Abonos Recibidos:', 'Payment history received:')}
                    </span>
                    
                    {activeAbonos.length === 0 ? (
                      <div className="text-center py-4 bg-white/10 rounded border border-dashed border-slate-200 text-slate-400 font-mono italic">
                        {tr('Sin abonos registrados en diferentes fechas.', 'No payments recorded on different dates.')}
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                        {activeAbonos.map((ab, index) => (
                          <div key={index} className="flex justify-between items-center p-2 bg-white/60 rounded border border-slate-200/50 text-[11px] font-mono">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">{ab.fecha}:</span>
                                <span className="text-emerald-400 font-semibold">
                                  {moneda === 'USD' ? formatUsd(ab.monto) : formatCop(ab.monto)}
                                </span>
                              </div>
                              {ab.notas && <span className="block text-[10px] text-slate-400 pt-0.5">{ab.notas}</span>}
                            </div>
                            <button 
                              type="button" 
                              onClick={() => handleRemoveAbono(index)}
                              className="text-rose-600 hover:text-rose-700 font-bold px-1 rounded transition text-sm cursor-pointer"
                              title={tr('Eliminar abono', 'Delete payment')}
                            >
                              &times;
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Add dynamic sub-payment form */}
                  <div className="p-3 bg-white/[0.01] border border-slate-200/75 rounded-lg space-y-3">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-blue-600 font-bold">
                      {tr('Registrar Abono en Otra Fecha:', 'Record a payment on another date:')}
                    </span>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[8px] font-mono text-slate-400 uppercase mb-0.5">{tr('Monto de Abono', 'Payment amount')}</label>
                        <input 
                          type="number"
                          min="0"
                          placeholder={tr('Monto...', 'Amount...')}
                          value={newAbonoMonto}
                          onChange={(e) => setNewAbonoMonto(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-full bg-white/60 text-emerald-400 border border-slate-200/80 p-1.5 rounded font-mono focus:outline-none text-xs"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-[8px] font-mono text-slate-400 uppercase mb-0.5">{tr('Fecha del Pago', 'Payment date')}</label>
                        <input 
                          type="date"
                          value={newAbonoFecha}
                          onChange={(e) => setNewAbonoFecha(e.target.value)}
                          className="w-full bg-white/60 text-slate-500 border border-slate-200/80 p-1.5 rounded font-mono text-[10px] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[8px] font-mono text-slate-400 uppercase mb-0.5">{tr('Referencia / Comentarios', 'Reference / Comments')}</label>
                      <input 
                        type="text"
                        placeholder={tr('Ej. Transferencia Bancolombia #5541', 'E.g. Bancolombia transfer #5541')}
                        value={newAbonoNotas}
                        onChange={(e) => setNewAbonoNotas(e.target.value)}
                        className="w-full bg-white/60 text-slate-900 border border-slate-200/80 p-1.5 rounded focus:outline-none placeholder-slate-400/50 text-xs"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleAddAbonoItem}
                      className="w-full py-1.5 bg-blue-600/10 hover:bg-blue-600/25 border border-blue-300/40 text-blue-600 text-[10px] font-mono font-bold rounded transition cursor-pointer"
                    >
                      {tr('+ Sumar Abono a Cuenta', '+ Add payment to account')}
                    </button>
                  </div>
                </div>
              ) : (
                // NEW SALE CREATION MODE: SINGLE INITIAL FIELD
                <div className="space-y-2">
                  <input 
                    type="number"
                    min="0"
                    value={adelanto}
                    onChange={(e) => setAdelanto(Number(e.target.value))}
                    className="w-full bg-slate-50 text-emerald-400 border border-slate-200 p-2 rounded font-mono focus:outline-none focus:border-emerald-300"
                    placeholder={tr('Monto pagado / anticipo...', 'Amount paid / advance...')}
                  />
                  {totalPactadoOriginal > 0 && (
                    <button
                      type="button"
                      onClick={() => setAdelanto(totalPactadoOriginal)}
                      className="w-full py-1 bg-white/[0.02] hover:bg-white/[0.05] text-[10px] font-mono text-blue-600 border border-slate-200 rounded"
                    >
                      {tr('Saldar Totalmente', 'Pay in full')}
                    </button>
                  )}
                  <span className="text-[10px] text-slate-400 block leading-tight">
                    {tr('Introduce un adelanto si el cliente ya pagó una parte. Luego podrás gestionar abonos con fechas específicas al editar.', 'Enter an advance if the client has already paid part of it. Later you can manage payments with specific dates when editing.')}
                  </span>
                </div>
              )}

              {totalPactadoOriginal > 0 && (
                <div className="pt-2 border-t border-slate-200/30 space-y-1 text-[11px] font-mono">
                  <div className="flex justify-between items-center text-slate-900">
                    <span>{tr('Saldo Pendiente:', 'Balance due:')}</span>
                    <span className={`font-bold ${totalPactadoOriginal - adelanto > 0 ? 'text-rose-600' : 'text-emerald-400'}`}>
                      {moneda === 'USD' 
                        ? formatUsd(Math.max(0, totalPactadoOriginal - adelanto)) 
                        : formatCop(Math.max(0, totalPactadoOriginal - adelanto))}
                    </span>
                  </div>
                  
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
                    <div 
                      className={`h-full rounded-full transition-all duration-300 ${adelanto >= totalPactadoOriginal ? 'bg-emerald-400' : 'bg-blue-600'}`}
                      style={{ width: `${Math.min(100, (adelanto / totalPactadoOriginal) * 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-slate-400 pt-0.5">
                    <span>{tr('Estado', 'Status')}: {adelanto >= totalPactadoOriginal ? tr('PAGADO TO.', 'PAID IN FULL') : (adelanto > 0 ? tr('CON ABONOS', 'PARTIALLY PAID') : tr('PENDIENTE', 'PENDING'))}</span>
                    <span>{Math.min(100, Math.round((adelanto / totalPactadoOriginal) * 100))}% {tr('Recibido', 'Received')}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Cuenta donde entra el dinero */}
            {accounts.length > 0 && (
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Cuenta (dónde entra)', 'Account (where it lands)')}</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                >
                  <option value="">{tr('— Sin cuenta —', '— No account —')}</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              </div>
            )}

            {/* IVA y Retención (opcional) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('IVA generado', 'VAT (IVA) charged')}</label>
                <input
                  type="number" min="0" step="any" placeholder="0"
                  value={ivaVenta}
                  onChange={(e) => setIvaVenta(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Retención en la fuente', 'Withholding tax (retención en la fuente)')}</label>
                <input
                  type="number" min="0" step="any" placeholder="0"
                  value={retencionVenta}
                  onChange={(e) => setRetencionVenta(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
                />
              </div>
            </div>

            {/* Notas */}
            <div>
              <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider font-mono text-[10px]">{tr('Notas de Transacción', 'Transaction notes')}</label>
              <input
                type="text"
                placeholder={tr('Ej: Cobro de kick-off inicial', 'E.g. Initial kick-off payment')}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full bg-slate-50 text-slate-900 border border-slate-200 p-2.5 rounded focus:outline-none"
              />
            </div>

            {/* LIVE PREVIEW BAR */}
            <div className="bg-white/[0.01] border border-slate-200 p-3 rounded-lg leading-relaxed space-y-1">
              <span className="text-[9px] font-mono tracking-wider uppercase text-slate-400 block text-center border-b border-slate-200/40 pb-1.5">
                {tr('Cómputo en Tiempo Real', 'Live calculation')}
              </span>
              <div className="flex flex-col gap-1 text-center font-mono text-[11px] pt-1 text-slate-900">
                <div>
                  <span className="text-slate-500">{tr('Total Pactado:', 'Agreed total:')}</span>{' '}
                  <span className="font-bold">{moneda === 'USD' ? formatUsd(totalPactadoOriginal) : formatCop(totalPactadoOriginal)}</span>
                </div>
                <div>
                  <span className="text-slate-500">{tr('Retención', 'Withholding')} ({Math.round(rateRentencion * 100)}%):</span>{' '}
                  <span className="text-rose-600 font-bold">
                    -{moneda === 'USD' ? formatUsd(retencionOriginalMoneda) : formatCop(retencionOriginalMoneda)}
                  </span>
                </div>
                <div className="border-t border-slate-200/50 pt-1 text-emerald-600">
                  <span className="text-slate-500">{tr('Neto fiscal antes de pasarela:', 'Net after tax, before gateway:')}</span>{' '}
                  <span className="font-bold font-semibold">
                    {moneda === 'USD' ? formatUsd(netoQueEntra) : formatCop(netoQueEntra)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button 
                type="submit"
                disabled={clientes.length === 0}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-black font-semibold font-display tracking-wide py-3 rounded transition cursor-pointer"
              >
                {editingVentaId ? tr('Guardar Cambios Venta', 'Save sale changes') : tr('Registrar Venta', 'Save sale')}
              </button>
              {editingVentaId && (
                <button 
                  type="button"
                  onClick={handleCancelEdit}
                  className="w-full bg-transparent border border-slate-200 hover:bg-white/[0.02] text-slate-500 hover:text-slate-900 font-semibold font-display py-2.5 rounded transition cursor-pointer text-xs"
                >
                  {tr('Cancelar Edición', 'Cancel editing')}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* List Ledger */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between">
          <div>
            <div className="bg-white/[0.02] border-b border-slate-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-mono tracking-widest text-slate-500 uppercase font-semibold">
                  {tr('Historial de Operaciones', 'Transaction history')}
                </h3>
                {/* Decirlo evita el susto de "me faltan ventas" al cambiar el
                    periodo en la cabecera. */}
                {ocultasPorPeriodo > 0 && (
                  <p className="mt-1 text-[10px] text-slate-500">
                    {tr(`Mostrando el periodo seleccionado arriba · ${ocultasPorPeriodo} venta${ocultasPorPeriodo === 1 ? '' : 's'} fuera de él`, `Showing the period selected above · ${ocultasPorPeriodo} sale${ocultasPorPeriodo === 1 ? '' : 's'} outside it`)}
                  </p>
                )}
              </div>

              {/* Dynamic search bar */}
              <div className="relative text-xs">
                <input 
                  type="text"
                  placeholder={tr('Buscar por cliente o servicio...', 'Search by client or service...')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-slate-50 text-slate-900 border border-slate-200 max-w-sm pl-8 pr-4 py-1.5 rounded focus:outline-none focus:border-blue-300 font-sans"
                />
                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-slate-100 text-slate-500 uppercase tracking-wider font-semibold font-mono border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">{tr('Fecha', 'Date')}</th>
                    <th className="px-5 py-3.5">{tr('Cliente', 'Client')}</th>
                    <th className="px-5 py-3.5">{tr('Servicio', 'Service')}</th>
                    <th className="px-5 py-3.5">{tr('Total Tarifa', 'Total rate')}</th>
                    <th className="px-5 py-3.5 text-orange-400">{tr('Rete', 'Withholding')}</th>
                    <th className="px-5 py-3.5 text-emerald-400">{tr('Neto Entra', 'Net received')}</th>
                    <th className="px-5 py-3.5">{tr('Adelanto', 'Advance')}</th>
                    <th className="px-5 py-3.5 text-right">{tr('Acción', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50">
                  {filteredVentas.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-12 text-center text-slate-400 font-mono">
                        {tr('Aún no registras ventas. Usa el formulario de arriba para registrar la primera.', 'You have not recorded any sales yet. Use the form above to record the first one.')}
                      </td>
                    </tr>
                  ) : (
                    filteredVentas.map((v, idx) => {
                      const totalOriginal = v.precio_venta_unitario * v.cantidad;
                      const reteOrig = calculateLoopRetention(v);
                      const gateway = calculatePaymentFees(v, config.trm);
                      const netOrig = Math.max(0, totalOriginal - reteOrig - gateway.totalDescuentos);

                      const isEditing = editingVentaId === v.id;
                      const actualEstado = v.estado_pago || (v.adelanto >= totalOriginal ? 'Pagado' : (v.adelanto > 0 ? 'Adelanto' : 'Pendiente'));

                      return (
                        <tr key={`${v.id}-${idx}`} className={`hover:bg-white/[0.01]/70 transition ${isEditing ? 'bg-blue-600/5 border-l-2 border-blue-300' : ''}`}>
                          <td className="px-5 py-4 font-mono text-slate-500">{v.fecha}</td>
                          <td className="px-5 py-4">
                            <span className="font-medium text-slate-900 block">{v.cliente_nombre}</span>
                            <span className="text-[9px] font-mono uppercase text-slate-400">
                              {v.tipo === 'Internacional' ? tr('Internacional', 'International') : tr('Nacional', 'Domestic')}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-slate-900">
                             <span>{v.servicio_nombre}</span>
                            {v.cantidad > 1 && (
                              <span className="text-[10px] font-mono text-slate-400 block mt-0.5">({v.cantidad} x {v.moneda === 'USD' ? formatUsd(v.precio_venta_unitario) : formatCop(v.precio_venta_unitario)})</span>
                            )}
                            {/* Qué factura la contiene y cuántas líneas tiene:
                                sin esto, tres ítems de una misma venta parecen
                                tres ventas sueltas. */}
                            {v.numero_factura && (
                              <span className="mt-1 inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-mono uppercase text-slate-500">
                                {v.numero_factura}
                                {(() => {
                                  const lineas = ventas.filter((o) => o.numero_factura === v.numero_factura).length;
                                  return lineas > 1 ? ` · ${lineas} ${tr('ítems', 'items')}` : '';
                                })()}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 font-mono font-semibold">
                            {v.moneda === 'USD' ? formatUsd(totalOriginal) : formatCop(totalOriginal)}
                          </td>
                          <td className="px-5 py-4 font-mono text-rose-600">
                            {reteOrig > 0 
                              ? `-${v.moneda === 'USD' ? formatUsd(reteOrig) : formatCop(reteOrig)}` 
                              : <span className="text-slate-400 italic">{tr('No ret.', 'No withholding')}</span>}
                          </td>
                          <td className="px-5 py-4 font-mono font-bold text-emerald-600">
                            {v.moneda === 'USD' ? formatUsd(netOrig) : formatCop(netOrig)}
                            {gateway.totalDescuentos > 0 && <span className="mt-1 block text-[9px] font-normal text-amber-700">{v.pasarela_pago || tr('Pasarela', 'Gateway')} −{v.moneda === 'USD' ? formatUsd(gateway.totalDescuentos) : formatCop(gateway.totalDescuentos)}{v.moneda === 'USD' ? ` · ${tr('neto', 'net')} ${formatCop(gateway.netoCop - reteOrig * gateway.tasaCop)} COP` : ''}</span>}
                          </td>
                          <td className="px-5 py-4">
                            <div className="font-mono text-slate-900">
                              {v.adelanto > 0 ? (
                                v.moneda === 'USD' ? formatUsd(v.adelanto) : formatCop(v.adelanto)
                              ) : (
                                <span className="text-slate-400 italic">{tr('Sin abonos', 'No payments')}</span>
                              )}
                            </div>
                            <div className="mt-1">
                              {actualEstado === 'Pagado' ? (
                                <span className="inline-block text-[9px] px-1.5 py-0.5 rounded-full font-mono text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 font-semibold">
                                  {tr('Pagado', 'Paid')}
                                </span>
                              ) : actualEstado === 'Adelanto' ? (
                                <span className="inline-block text-[9px] px-1.5 py-0.5 rounded-full font-mono text-amber-400 bg-amber-500/15 border border-amber-500/30 font-semibold">
                                  {tr('Abono/Adelanto', 'Partial/Advance')}
                                </span>
                              ) : (
                                <span className="inline-block text-[9px] px-1.5 py-0.5 rounded-full font-mono text-red-400 bg-red-500/15 border border-red-500/30 font-semibold">
                                  {tr('Pendiente', 'Pending')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="flex items-center justify-end gap-2 text-right">
                              <button 
                                onClick={() => handleStartEdit(v)}
                                className="bg-white/40 text-blue-600 hover:text-slate-900 p-1.5 transition rounded-lg hover:bg-blue-600/10 cursor-pointer"
                                title={tr('Editar venta / Registrar abonos', 'Edit sale / Record payments')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <InlineDeleteConfirm
                                confirming={confirmDeleteId === v.id}
                                onRequestConfirm={() => setConfirmDeleteId(v.id)}
                                onConfirm={() => handleDelete(v.id)}
                                onCancel={() => setConfirmDeleteId(null)}
                                className="justify-end max-w-[70px] ml-auto"
                                requestTitle={tr('Borrar entrada', 'Delete entry')}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
