import { useEffect, useState } from 'react';
import { Building2, Loader2, Network, Plus, Share2, UserPlus, X } from 'lucide-react';
import {
  listMyOrganizations, createOrganization, setOrganizationSharing,
  listOrganizationMembers, shareOrganization, revokeOrganizationMember, cancelOrganizationInvite,
  type Organization, type OrganizationMember,
} from '../lib/organizationsService';
import { useToast, errMsg } from './ui/toast';
import { PERMISSION_MODULES, type PermisosMap } from '../lib/collaboratorsService';
import { useTr } from '../i18n/locale';

// Alta y gobierno del árbol de organizaciones: un holding contenedor y sus
// empresas. Cada empresa es una cuenta aislada; el holding las ve todas.
// Ver docs/DISENO_ORGANIZACIONES.md.

export default function OrganizationsManager() {
  const tr = useTr();
  const { success: toastOk, error: toastErr } = useToast();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Alta inicial del holding.
  const [holdingNombre, setHoldingNombre] = useState('');
  const [propiaNombre, setPropiaNombre] = useState('');
  // Alta de una empresa dentro del holding.
  const [empresaNombre, setEmpresaNombre] = useState('');
  const [empresaEmail, setEmpresaEmail] = useState('');
  const [empresaExterna, setEmpresaExterna] = useState(false);

  const reload = () => {
    setLoading(true);
    listMyOrganizations()
      .then(setOrgs)
      .catch((e) => toastErr(`${tr('No se pudieron cargar las organizaciones', 'Could not load the organizations')}: ${errMsg(e)}`))
      .finally(() => setLoading(false));
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, []);

  const holding = orgs.find((o) => !o.parentOrgId && orgs.some((h) => h.parentOrgId === o.id))
    ?? orgs.find((o) => !o.parentOrgId && !o.dataUserId);
  const empresas = holding ? orgs.filter((o) => o.parentOrgId === holding.id) : [];

  const crearHolding = async () => {
    if (!holdingNombre.trim() || !propiaNombre.trim()) {
      toastErr(tr('Escribe el nombre del holding y el de tu empresa.', 'Enter the name of the holding and of your company.'));
      return;
    }
    setSaving(true);
    try {
      // El holding es contenedor: no tiene datos propios. Tu empresa sí, y
      // queda vinculada a tu cuenta actual.
      const holdingId = await createOrganization({ nombre: holdingNombre, compartePorDefecto: true });
      await createOrganization({
        nombre: propiaNombre,
        parentOrgId: holdingId,
        vincularMiCuenta: true,
        compartePorDefecto: true,
      });
      setHoldingNombre(''); setPropiaNombre('');
      toastOk(tr('Holding creado. Ya puedes añadir las demás empresas.', 'Holding created. You can now add the other companies.'));
      reload();
    } catch (e: any) { toastErr(`${tr('No se pudo crear', 'Could not create')}: ${errMsg(e)}`); } finally { setSaving(false); }
  };

  const agregarEmpresa = async () => {
    if (!holding) return;
    if (!empresaNombre.trim()) { toastErr(tr('Escribe el nombre de la empresa.', 'Enter the company name.')); return; }
    if (empresaExterna && !empresaEmail.trim()) { toastErr(tr('Escribe el correo del socio.', 'Enter the partner\'s email.')); return; }
    setSaving(true);
    try {
      await createOrganization({
        nombre: empresaNombre,
        parentOrgId: holding.id,
        inviteEmail: empresaExterna ? empresaEmail : null,
      });
      setEmpresaNombre(''); setEmpresaEmail('');
      toastOk(tr('Empresa añadida. Ya puedes elegirla en el selector de empresas.', 'Company added. You can now pick it in the company selector.'));
      window.dispatchEvent(new Event('ferova:organizations-changed'));
      reload();
    } catch (e: any) { toastErr(`${tr('No se pudo añadir', 'Could not add')}: ${errMsg(e)}`); } finally { setSaving(false); }
  };

  // --- Personas con acceso a una empresa ---
  const [gestionando, setGestionando] = useState<Organization | null>(null);
  const [miembros, setMiembros] = useState<OrganizationMember[] | null>(null);
  const [nuevoEmail, setNuevoEmail] = useState('');
  const [nuevoRol, setNuevoRol] = useState<'admin' | 'colaborador'>('colaborador');
  // Pestañas marcadas. Vacío = acceso completo, que es lo que casi siempre se
  // quiere; recortar es la excepción y por eso está plegado.
  const [permisos, setPermisos] = useState<PermisosMap>({});
  const [verPermisos, setVerPermisos] = useState(false);
  const togglePestana = (tab: string) => setPermisos((prev) => {
    const next = { ...prev };
    if (next[tab]?.view) delete next[tab];
    // Ver implica poder trabajar en esa pestaña: separar ver de editar aquí
    // daría cuatro estados por pestaña y nadie los repasaría uno a uno.
    else next[tab] = { view: true, edit: true };
    return next;
  });

  const abrirPersonas = async (org: Organization) => {
    setGestionando(org); setMiembros(null); setNuevoEmail('');
    try { setMiembros(await listOrganizationMembers(org.id)); }
    catch (e: any) { toastErr(`${tr('No se pudo cargar quién tiene acceso', 'Could not load who has access')}: ${errMsg(e)}`); }
  };

  const compartir = async () => {
    if (!gestionando || !nuevoEmail.trim()) { toastErr(tr('Escribe el correo de la persona.', 'Enter the person\'s email.')); return; }
    setSaving(true);
    try {
      const resultado = await shareOrganization(gestionando.id, nuevoEmail, nuevoRol, permisos);
      toastOk(resultado === 'agregado'
        ? tr('Listo: ya puede entrar a esta empresa desde su selector.', 'Done: they can now enter this company from their selector.')
        : tr('Invitación guardada: entrará sola cuando se registre con ese correo.', 'Invitation saved: they will get in automatically when they sign up with that email.'));
      setNuevoEmail(''); setPermisos({}); setVerPermisos(false);
      setMiembros(await listOrganizationMembers(gestionando.id));
    } catch (e: any) { toastErr(`${tr('No se pudo compartir', 'Could not share')}: ${errMsg(e)}`); } finally { setSaving(false); }
  };

  const quitarAcceso = async (m: OrganizationMember) => {
    if (!gestionando) return;
    try {
      if (m.userId) await revokeOrganizationMember(gestionando.id, m.userId);
      else await cancelOrganizationInvite(gestionando.id, m.email);
      setMiembros(await listOrganizationMembers(gestionando.id));
    } catch (e: any) { toastErr(`${tr('No se pudo quitar', 'Could not remove')}: ${errMsg(e)}`); }
  };

  const toggleCompartir = async (org: Organization) => {
    const next = !org.compartePorDefecto;
    setOrgs((prev) => prev.map((o) => o.id === org.id ? { ...o, compartePorDefecto: next } : o));
    try { await setOrganizationSharing(org.id, next); }
    catch (e: any) { toastErr(`${tr('No se pudo cambiar', 'Could not change')}: ${errMsg(e)}`); reload(); }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-700"><Network className="h-4 w-4" /></span>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{tr('Holding y empresas', 'Holding and companies')}</h3>
          <p className="text-xs text-slate-500">
            {tr('Cada empresa es una cuenta aparte y sus datos no se cruzan. Desde el holding las ves todas.', 'Each company is a separate account and its data is never mixed. From the holding you see them all.')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> {tr('Cargando…', 'Loading…')}
        </div>
      ) : !holding ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-4">
          <p className="mb-3 text-xs text-slate-600">
            {tr('Todavía no hay holding. Se crean dos cosas: el holding, que no tiene datos propios y sirve para ver el conjunto, y tu empresa, que queda vinculada a esta cuenta con todo lo que ya tienes.', 'There is no holding yet. Two things are created: the holding, which has no data of its own and is used to see the whole group, and your company, which is linked to this account with everything you already have.')}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={holdingNombre}
              onChange={(e) => setHoldingNombre(e.target.value)}
              placeholder={tr('Nombre del holding', 'Holding name')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              value={propiaNombre}
              onChange={(e) => setPropiaNombre(e.target.value)}
              placeholder={tr('Tu empresa (p. ej. Ferova)', 'Your company (e.g. Ferova)')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <button
            onClick={crearHolding}
            disabled={saving}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {tr('Crear el holding', 'Create the holding')}
          </button>
        </div>
      ) : (
        <>
          <div className="rounded-lg border border-slate-200">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
              <Network className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-xs font-semibold text-slate-900">{holding.nombre}</span>
              <span className="text-[10px] text-slate-400">{tr('holding', 'holding')}</span>
            </div>
            {empresas.length === 0 ? (
              <p className="px-3 py-4 text-xs text-slate-500">{tr('Aún no hay empresas dentro del holding.', 'There are no companies in the holding yet.')}</p>
            ) : empresas.map((o) => (
              <div key={o.id} className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-b-0">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-slate-900">{o.nombre}</span>
                  <span className="block text-[10px] text-slate-400">
                    {o.dataUserId
                      ? tr('Cuenta activa', 'Active account')
                      : o.inviteEmail
                        ? tr(`Invitación enviada a ${o.inviteEmail} — se enlaza al registrarse`, `Invitation sent to ${o.inviteEmail} — links when they sign up`)
                        : tr('Sin cuenta vinculada', 'No linked account')}
                  </span>
                </span>
                <button
                  onClick={() => abrirPersonas(o)}
                  title={tr('Dar acceso a esta empresa a otras personas', 'Give other people access to this company')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                >
                  <UserPlus className="h-3 w-3" /> {tr('Personas', 'People')}
                </button>
                <button
                  onClick={() => toggleCompartir(o)}
                  title={tr('Si está activo, lo que se escriba en esta empresa alimenta el cerebro del holding por defecto', 'When on, what is written in this company feeds the holding\'s memory by default')}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-medium transition ${
                    o.compartePorDefecto
                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <Share2 className="h-3 w-3" />
                  {o.compartePorDefecto ? tr('Comparte con el holding', 'Shares with the holding') : tr('No comparte', 'Does not share')}
                </button>
              </div>
            ))}
          </div>

          <fieldset className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--fv-ink-2)]">
            <legend className="mb-2 font-semibold">{tr('Nueva empresa', 'New company')}</legend>
            <label className="flex items-center gap-2"><input type="radio" name="company-management" checked={!empresaExterna} onChange={() => setEmpresaExterna(false)} />{tr('Gestionada por mí', 'Managed by me')}</label>
            <label className="flex items-center gap-2"><input type="radio" name="company-management" checked={empresaExterna} onChange={() => setEmpresaExterna(true)} />{tr('Con un socio externo', 'With an external partner')}</label>
          </fieldset>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              value={empresaNombre}
              onChange={(e) => setEmpresaNombre(e.target.value)}
              placeholder={tr('Nombre de la empresa', 'Company name')}
              aria-label={tr('Nombre de la nueva empresa', 'New company name')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
            {empresaExterna && <input
              value={empresaEmail}
              onChange={(e) => setEmpresaEmail(e.target.value)}
              placeholder={tr('Correo del socio', 'Partner email')}
              aria-label={tr('Correo del socio', 'Partner email')}
              type="email"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />}
          </div>
          <button
            onClick={agregarEmpresa}
            disabled={saving}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {tr('Añadir empresa', 'Add company')}
          </button>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            {tr('Con "Personas" puedes dar acceso a esta empresa sin compartir las demás empresas del holding.', 'With "People" you can give access to this company without sharing the other companies in the holding.')}
          </p>

          {gestionando && (
            <div
              className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-3"
              role="dialog" aria-modal="true" aria-label={tr(`Personas con acceso a ${gestionando.nombre}`, `People with access to ${gestionando.nombre}`)}
              onClick={(e) => { if (e.target === e.currentTarget) setGestionando(null); }}
            >
              <div className="my-8 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{tr('Quién puede entrar a', 'Who can enter')} {gestionando.nombre}</p>
                    <p className="text-[11px] text-slate-500">
                      {tr('Estas personas verán esta empresa en su selector, con sus datos. No verán las demás empresas del holding.', 'These people will see this company in their selector, with its data. They will not see the other companies in the holding.')}
                    </p>
                  </div>
                  <button type="button" onClick={() => setGestionando(null)} aria-label={tr('Cerrar', 'Close')} className="text-slate-500 hover:text-slate-900"><X className="h-4 w-4" /></button>
                </div>

                {miembros === null ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {tr('Cargando…', 'Loading…')}</div>
                ) : (
                  <ul className="mb-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {miembros.length === 0 && <li className="px-3 py-3 text-xs text-slate-500">{tr('Todavía nadie más.', 'Nobody else yet.')}</li>}
                    {miembros.map((m) => (
                      <li key={`${m.email}-${m.estado}`} className="flex items-center gap-2 px-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs text-slate-800">{m.email}</span>
                          <span className="block text-[10px] text-slate-400">
                            {m.rol === 'owner' ? tr('Dueño', 'Owner') : m.rol === 'admin' ? tr('Administra la empresa', 'Manages the company') : tr('Ve y trabaja en la empresa', 'Views and works in the company')}
                            {m.estado === 'invitado' && tr(' · pendiente de registrarse', ' · pending sign-up')}
                          </span>
                        </span>
                        {m.rol !== 'owner' && (
                          <button
                            onClick={() => quitarAcceso(m)}
                            className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            {tr('Quitar', 'Remove')}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                  <input
                    value={nuevoEmail}
                    onChange={(e) => setNuevoEmail(e.target.value)}
                    placeholder={tr('Correo de la persona', 'Person\'s email')}
                    type="email"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <select
                    value={nuevoRol}
                    onChange={(e) => setNuevoRol(e.target.value as 'admin' | 'colaborador')}
                    aria-label={tr('Rol', 'Role')}
                    className="rounded-lg border border-slate-200 px-2 py-2 text-xs text-slate-700"
                  >
                    <option value="colaborador">{tr('Trabaja en la empresa', 'Works in the company')}</option>
                    <option value="admin">{tr('La administra', 'Manages it')}</option>
                  </select>
                  <button
                    onClick={compartir}
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} {tr('Dar acceso', 'Give access')}
                  </button>
                </div>
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setVerPermisos((v) => !v)}
                    className="text-[11px] font-semibold text-blue-700 hover:text-blue-900"
                  >
                    {verPermisos ? tr('Ocultar permisos', 'Hide permissions') : tr('Elegir qué puede ver (opcional)', 'Choose what they can see (optional)')}
                  </button>
                  {verPermisos && (
                    <div className="mt-2 max-h-52 overflow-y-auto rounded-lg border border-slate-200 p-2">
                      <p className="mb-2 text-[10px] text-slate-500">
                        {tr('Sin marcar nada, ve toda la empresa. Marca pestañas para recortarle el acceso.', 'With nothing checked, they see the whole company. Check tabs to limit their access.')}
                      </p>
                      {PERMISSION_MODULES.map((modulo) => (
                        <div key={modulo.group} className="mb-2">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{modulo.group}</p>
                          <div className="flex flex-wrap gap-1">
                            {modulo.tabs.map((tab) => {
                              const activo = permisos[tab.id]?.view === true;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => togglePestana(tab.id)}
                                  aria-pressed={activo}
                                  className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                                    activo
                                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                                  }`}
                                >
                                  {tab.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                  {tr('Si la persona todavía no tiene cuenta, queda invitada y entra sola al registrarse con ese correo — y conserva los permisos que le pongas ahora. Si ya la tiene, le llega un aviso en la campana. "La administra" además le deja dar acceso a otros.', 'If the person does not have an account yet, they are invited and get in automatically when they sign up with that email — and they keep the permissions you set now. If they already have one, they get a notice in the bell. "Manages it" also lets them give access to others.')}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
