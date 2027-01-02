import { NICO_EMAIL } from '../lib/nicoWhatsApp';

/** How to invite NickMark to each platform without giving a password. Steps checked against each help center on 2027-01-01. */
export type Guide = { name: string; url: string; es: string[]; en: string[]; /** Said when the platform may not allow it. */ es2?: string; en2?: string; /** Platform name in the keys list, for «mejor doy la clave». */ key: string };
const mail = NICO_EMAIL;

export const SITE_GUIDES: Record<string, Guide> = {
  wordpress: { name: 'WordPress', url: '', key: 'WordPress',
    es: ['Entra a tu WordPress y abre **Usuarios › Añadir nuevo**.', `Escribe el correo ${mail}.`, 'En perfil elige **Administrador** y guarda.'],
    en: ['Open your WordPress and go to **Users › Add New**.', `Type the email ${mail}.`, 'Choose the **Administrator** role and save.'] },
  shopify: { name: 'Shopify', url: 'https://admin.shopify.com/', key: 'Shopify',
    es: ['En Shopify abre **Configuración › Usuarios**.', `Toca **Agregar usuarios** y escribe ${mail}.`, 'Dale el rol de **Administrador** y guarda.'],
    en: ['In Shopify open **Settings › Users**.', `Tap **Add users** and type ${mail}.`, 'Give it the **Administrator** role and save.'],
    es2: 'El plan Basic no deja agregar usuarios. Si es tu caso, danos la clave más abajo.', en2: 'The Basic plan does not allow more users. If that is yours, share the password below.' },
  webflow: { name: 'Webflow', url: 'https://webflow.com/dashboard', key: 'Webflow',
    es: ['En Webflow abre **Workspace settings › Team**.', `Toca **Invite** y escribe ${mail}.`, 'Elige el rol **Admin** y envía la invitación.'],
    en: ['In Webflow open **Workspace settings › Team**.', `Tap **Invite** and type ${mail}.`, 'Choose the **Admin** role and send it.'],
    es2: 'Si Webflow te pide pagar un puesto más, no lo pagues: danos la clave más abajo.', en2: 'If Webflow asks you to pay for another seat, do not: share the password below.' },
  wix: { name: 'Wix', url: 'https://manage.wix.com/', key: 'Wix',
    es: ['En el panel de tu sitio abre **Roles y permisos**.', `Toca **Invitar** y escribe ${mail}.`, 'Elige **Administrador (copropietario)** y envía.'],
    en: ['In your site dashboard open **Roles & Permissions**.', `Tap **Invite** and type ${mail}.`, 'Choose **Admin (Co-Owner)** and send.'] },
};
export const DOMAIN_GUIDES: Record<string, Guide> = {
  godaddy: { name: 'GoDaddy', url: 'https://account.godaddy.com/access', key: 'Dominio (GoDaddy)',
    es: ['Entra a GoDaddy y abre **Acceso delegado**.', `En «Personas que pueden acceder a mi cuenta» toca **Invitar** y escribe ${mail}.`, 'Elige **Productos y dominios** (sin compras) y envía.'],
    en: ['Sign in to GoDaddy and open **Delegate Access**.', `Under "People who can access my account" tap **Invite to Access** and type ${mail}.`, 'Choose **Products & Domains** (no purchases) and send.'] },
  hostinger: { name: 'Hostinger', url: 'https://hpanel.hostinger.com/', key: 'Hosting',
    es: ['En Hostinger abre tu **perfil › Compartir cuenta** (Account sharing).', `En **Dar acceso** escribe ${mail}.`, 'Elige **Colaborador** (sin compras) y confirma con el código que te llega.'],
    en: ['In Hostinger open **Profile › Account sharing**.', `In **Give access** type ${mail}.`, 'Choose **Collaborator** (no purchases) and confirm with the code you get.'] },
  namecheap: { name: 'Namecheap', url: 'https://ap.www.namecheap.com/domains/list/', key: 'Dominio (GoDaddy)',
    es: ['En **Domain List** toca **Manage** en tu dominio.', `Abre **Sharing & Transfer** y en Share Access escribe ${mail}.`, 'Marca los permisos y confirma.'],
    en: ['In **Domain List** tap **Manage** on your domain.', `Open **Sharing & Transfer** and under Share Access type ${mail}.`, 'Tick the permissions and confirm.'] },
};
/** Sites built inside GoDaddy are opened with the same access as the domain. */
SITE_GUIDES.godaddy_builder = DOMAIN_GUIDES.godaddy!;
/** Domain bought where the site is: inviting to the site is enough. */
export const SAME_PLACE = (platform: string, registrar: string) => platform === registrar || (platform === 'godaddy_builder' && registrar === 'godaddy');
