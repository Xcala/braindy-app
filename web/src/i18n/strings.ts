// UI copy. English is the source; Spanish must cover every key (TypeScript enforces it).
import { proposalsEn, proposalsEs } from './proposalStrings';
import { requestsEn, requestsEs } from './requestStrings';
import { teamHomeEn, teamHomeEs } from './teamHomeStrings';
import { accessEn, accessEs } from './accessStrings';
import { reviewEn, reviewEs } from './reviewStrings';
import { onboardingEn, onboardingEs } from './onboardingStrings';
import { billingEn, billingEs } from './billingStrings';
import { planEn, planEs } from './planStrings';
import { cuentaTabEn, cuentaTabEs } from './cuentaTabStrings';
import { planFormEn, planFormEs } from './planFormStrings';
import { contractEn, contractEs } from './contractStrings';
import { costEn, costEs } from './costStrings';
import { toolsEn, toolsEs } from './toolsStrings';
import { agentPriceEn, agentPriceEs } from './agentPriceStrings';
import { voiceEn, voiceEs } from './voiceStrings';
import { uxEn, uxEs } from './uxStrings';
import { brainEn, brainEs } from './brainStrings';
import { polishEn, polishEs } from './polishStrings';
import { criterioEn, criterioEs } from './criterioStrings';
import { studioEn, studioEs } from './studioStrings';
import { homeGridEn, homeGridEs } from './homeGridStrings';
import { linksEn, linksEs } from './linksStrings';
import { brandEditEn, brandEditEs } from './brandEditStrings';
import { whatsappEn, whatsappEs } from './whatsappStrings';
import { pwaEn, pwaEs } from './pwaStrings';
import { canDoEn, canDoEs } from './canDoStrings';
import { pautaEn, pautaEs } from './pautaStrings';
import { cuentasEn, cuentasEs } from './cuentasStrings';
import { pagosEn, pagosEs } from './pagosStrings';
import { releaseEn, releaseEs } from './releaseStrings';
import { todayEn, todayEs } from './todayStrings';
import { menuEn, menuEs } from './menuStrings';
import { alertEn, alertEs } from './alertStrings';
import { adminNavEn, adminNavEs } from './adminNavStrings';
import { waAccessEn, waAccessEs } from './waAccessStrings';
import { intakeEn, intakeEs } from './intakeStrings';
import { credFormEn, credFormEs } from './credFormStrings';
import { versionEn, versionEs } from './versionStrings';
import { viewerEn, viewerEs } from './viewerStrings';
import { karolEn, karolEs } from './karolStrings';
import { publishEn, publishEs } from './publishStrings';
import { reuseEn, reuseEs } from './reuseStrings';
import { appsViewEn, appsViewEs } from './appsViewStrings';
import { sitePanelEn, sitePanelEs } from './sitePanelStrings';
import { creditsEn, creditsEs } from './creditsStrings';
import { catalogEn, catalogEs } from './catalogStrings';
import { topUpEn, topUpEs } from './topUpStrings';
import { cardsEn, cardsEs } from './cardsStrings';
import { seasonEn, seasonEs } from './seasonStrings';
import { calendarEn, calendarEs } from './calendarStrings';
import { socialStatsEn, socialStatsEs } from './socialStatsStrings';
import { webStatsEn, webStatsEs } from './webStatsStrings';
import { adStatsEn, adStatsEs } from './adStatsStrings';
import { guideEn, guideEs } from './guideStrings';
import { wrapEn, wrapEs } from './wrapStrings';
import { logoDlEn, logoDlEs } from './logoDlStrings';
import { helpEn, helpEs } from './helpStrings';
import { libraryEn, libraryEs } from './libraryStrings';
import { resEn, resEs } from './resourceStrings';
import { searchStatsEn, searchStatsEs } from './searchStatsStrings';
import { commentEditEn, commentEditEs } from './commentEditStrings';
import { aiHealthEn, aiHealthEs } from './aiHealthStrings';
import { usageEn, usageEs } from './usageStrings';
import { qualityEn, qualityEs } from './qualityStrings';
import { outcomeEn, outcomeEs } from './outcomeStrings';
import { requestFilterEn, requestFilterEs } from './requestFilterStrings';
import { askPanelEn, askPanelEs } from './askPanelStrings';
import { requestsEmptyEn, requestsEmptyEs } from './requestsEmptyStrings';
import { cricketEn, cricketEs } from './cricketStrings';
import { brainMapEn, brainMapEs } from './brainMapStrings';
import { brainLoopEn, brainLoopEs } from './brainLoopStrings';
import { brainToolsEn, brainToolsEs } from './brainToolsStrings';
import { wishEn, wishEs } from './wishStrings';
import { groupHomeEn, groupHomeEs } from './groupHomeStrings';
import { pageHeadEn, pageHeadEs } from './pageHeadStrings';
import { planProposalEn, planProposalEs } from './planProposalStrings';
import { uxCompEn, uxCompEs } from './uxCompStrings';
import { brandsAdminEn, brandsAdminEs } from './brandsAdminStrings';

const baseEn = {
  'nav.brand': 'My brand',
  'nav.orders': 'Requests', 'nav.deliveries': 'Deliveries', 'nav.deliveriesShort': 'Deliveries', 'nav.reportShort': 'Results', 'sub.identity': 'Identity', 'sub.essence': 'Essence', 'sub.visual': 'Visual', 'sub.docs': 'Documents', 'sub.research': 'Research', 'sub.files': 'Files', 'sub.apps': 'Apps / Web', 'sub.kit': 'Brand kit', 'sub.deliveries': 'Deliveries', 'sub.library': 'Library', 'sub.sites': 'Sites and apps', 'sub.agents': 'Agents', 'sub.strategy': 'Strategy', 'sub.stats': 'Stats', 'sub.socialCal': 'Social calendar',
  'nav.assets': 'My assets',
  'nav.ask': 'Ask for something',
  'nav.requests': 'Requests',
  'nav.accesses': 'Third Party Apps',
  'nav.brands': 'Brands',
  'nav.team': 'Team',
  'common.signOut': 'Sign out',
  'common.useSuggestion': 'Use the suggestion',
  'common.loading': 'Loading',
  'common.comingPhase': 'Coming in phase {n}.',
  'common.copy': 'Copy',
  'brand.pantoneApprox': 'Nearest Pantone (approximate): confirm with a printed swatch book',
  'common.copied': 'Copied', 'common.showAll': 'See all ({n})', 'common.showLess': 'See less',
  'common.download': 'Download',
  'common.open': 'Open',
  'brand.tapToZoom': 'Enlarge',
  'common.cancel': 'Cancel',
  'common.search': 'Search',
  'brand.switch': 'Brand',
  'brand.choose': 'Choose a brand',
  'brand.search': 'Search brands',
  'brand.searchN': 'Search {n} brands',
  'brand.noMatch': 'No brand matches.',
  'brand.recent': 'Recent',
  'brand.admin': 'Braindy admin',
  'nav.sections': 'Brand sections',
  'nav.account': 'Account menu',
  'role.admin': 'Admin',
  'role.client': 'Client',
  'brand.none': 'No brand selected.',
  'brand.logos': 'Logos',
  'brand.colors': 'Colors',
  'brand.typography': 'Typography',
  'brand.fontDownload': 'Download font', 'brand.fontAdobe': 'Activate on Adobe Fonts', 'brand.fontFind': 'Find where to download it',
  'lb.image': 'Image', 'lb.download': 'Download', 'lb.close': 'Close', 'lb.prev': 'Previous', 'lb.next': 'Next',
  'files.uploadsName': 'Uploaded by your team', 'files.approvedName': 'Approved deliveries', 'fa.none': 'Your client sees none of these folders. They only see what they upload.', 'fa.asClient': 'View as client', 'fa.asClientOn': 'Viewing as your client: this is exactly what they see.', 'fa.exitClient': 'Back to my view', 'files.folderRename': 'Rename folder', 'files.folderTrash': 'Folder to the trash', 'files.folderTrashConfirm': 'Send “{name}” and everything inside to the trash? Only in Braindy: Drive does not change. You can restore the files for 30 days.', 'fa.clientSees': 'The client sees {n} of {m} folders', 'fa.showAll': 'Show all', 'fa.hideAll': 'Hide all', 'fa.hideAllConfirm': 'Hide every folder from the client? You can show them again anytime.', 'fa.on': 'Client sees it', 'fa.off': 'Hidden from client', 'fa.toggleLabel': 'Visible to the client: {name}', 'fa.onHint': 'The client sees this folder. Tap to hide it.', 'fa.offHint': 'Hidden from the client. Tap to show it.', 'fa.root': 'Loose files', 'fa.error': 'Could not save. Try again.', 'fa.hiddenTag': 'hidden from the client',
  'bf.title': 'Brand documents', 'bf.sub': 'The brand book and everything made around the brand.', 'files.delete': 'Delete', 'files.more': 'More actions', 'files.rename': 'Rename', 'files.renamePrompt': 'New name', 'files.share': 'Copy link (7 days)', 'files.shareDone': 'Link copied. It works for 7 days.', 'files.move': 'Move to…', 'files.moveTo': 'Move to', 'files.moveBtn': 'Move', 'files.moved': 'Moved.', 'files.rootFolder': 'Main folder', 'files.zip': 'Download .zip', 'files.zipTooBig': 'Too much for one .zip (2 GB max). Pick fewer files.', 'files.toTrash': 'Move to trash', 'files.trash': 'Trash', 'files.trashSub': 'Files stay here {days} days, then they are gone for good.', 'files.trashEmpty': 'The trash is empty.', 'files.restore': 'Restore', 'files.purge': 'Delete for good', 'files.purgeConfirm': 'Delete “{name}” for good? It cannot be undone.', 'files.back': 'Back to files', 'files.dups': '{n} repeated copies here (same name and size).', 'files.dupsPick': 'Select the copies', 'files.everywhere': 'All folders', 'files.inFolder': 'in {name}', 'files.uploadHere': 'Upload here', 'files.dropHere': 'Drop files to upload them to {name}', 'files.actionError': 'Something failed. Try again.', 'files.trashedN': '{n} moved to the trash.', 'files.restoredN': '{n} restored.', 'files.purged': 'Deleted for good.', 'files.renamed': 'Name changed.', 'files.rangeHint': 'Tip: hold Shift to tick a whole range.', 'files.sort': 'Sort', 'files.sort.name': 'Name A–Z', 'files.sort.new': 'Newest first', 'files.sort.old': 'Oldest first', 'files.sort.big': 'Largest first', 'files.selected': '{n} selected', 'files.selectAll': 'Select all', 'files.clearSel': 'Cancel', 'files.deleteSel': 'Delete {n}', 'files.deleteSelConfirm': 'Move {n} files to the trash? You can restore them for 30 days.', 'files.select': 'Select', 'files.deleteConfirm': 'Move “{name}” to the trash? You can restore it for 30 days.', 'files.deleteError': 'Could not delete the file. Try again.', 'bf.pin': 'Add to My brand', 'bf.pinned': 'In My brand', 'bf.unpin': 'Remove from My brand', 'bf.unpinConfirm': 'Remove this document from My brand? The file stays in Files.',
  'bsec.title': 'What this brand can use', 'bsec.hint': 'Switch a part off for everyone in the brand, for example Requests when the contract ends. Home is always on.',
  'perm.profile': 'What they can see', 'perm.all': 'Sees everything', 'perm.team': 'Team', 'perm.view': 'View only', 'perm.custom': 'Custom', 'perm.allHint': 'Everything, including Third-party apps and Payments. Can invite their team.', 'perm.teamHint': 'Everything except Third-party apps and Payments.', 'perm.viewHint': 'Sees the brand, files, apps, research and results. Does not request or approve.', 'perm.sections': 'Sections', 'perm.billing': 'Payments', 'perm.hint': 'Pick a profile or tap each section to open or close it. Home is always open.', 'perm.groupHint': 'This is a group: what you give here applies to all its brands. For someone from one brand only, invite them from that brand.', 'perm.error': 'Could not save the change. Try again.',
  'brand.voice': 'Voice',
  'brand.essence': 'Essence',
  'brand.tone': 'Tone principles',
  'brand.is': 'We sound',
  'brand.isNot': 'We never sound',
  'brand.empty': 'This brand book is still being prepared.',
  'brand.group': 'Group',
  'brand.inGroup': 'Part of {name}',
  'brand.children': 'Brands in this group',
  'brand.childrenSub': '{n} brands. Open any of them, or work on the whole group from here.',
  'brand.heroLabel': 'My brand · Your brand, remembered',
  'brand.openFiles': 'Open brand files',
  'brand.onThisPage': 'On this page',
  'brand.quickCopy': 'Quick copy',
  'brand.logosSub': 'Every version, on every ground.',
  'brand.logoPrimary': 'Primary',
  'brand.logoSecondary': 'Secondary',
  'brand.logoIcon': 'Icon',
  'brand.logoVariation': 'Variation',
  'brand.logoVariations': 'Other versions',
  'brand.ground.white': 'On white',
  'brand.ground.dark': 'On dark',
  'brand.ground.fog': 'On light gray',
  'brand.ground.mono': 'One color',
  'brand.ground.checker': 'Transparent',
  'brand.changeGround': 'Change background',
  'brand.imageCopied': 'Image copied',
  'brand.linkCopied': 'Link copied',
  'brand.colorsSub': '{n} brand colors. Click a value to copy it.',
  'brand.toConfirm': 'To confirm',
  'brand.toneBalance': 'Tone balance',
  'brand.notSet': 'Not set yet',
  'brand.tradition': 'Tradition',
  'brand.modernity': 'Modernity',
  'brand.intellect': 'Intellect',
  'brand.emotion': 'Emotion',
  'brand.keyLanguage': 'Key language',
  'brand.work': 'Approved work',
  'brand.workSub': 'The reference for what comes next.',
  'assets.logodeck': 'Logo decks',
  'assets.marketmap': 'Market maps & research',
  'assets.file': 'Files',
  'assets.empty': 'No files here yet.',
  'files.title': 'Files',
  'files.name': 'Name',
  'files.type': 'Type',
  'files.size': 'Size',
  'files.modified': 'Modified',
  'files.search': 'Search files',
  'files.searchIn': 'Search in {name}',
  'files.filter': 'Filter by type',
  'files.view': 'View',
  'files.grid': 'Grid view',
  'files.listView': 'List view',
  'files.folders': 'Folders',
  'files.files': 'Files',
  'files.noMatch': 'No file matches.',
  'files.showMore': 'Show {n} more', 'req.moreN': 'See {n} more', 'req.filter.all': 'All', 'req.filter.to_approve': 'To approve', 'req.filter.in_production': 'In progress', 'req.filter.done': 'Delivered',
  'files.uploadsHint': 'Your team drops files here',
  'files.newFolder': 'New folder', 'files.newFolderPh': 'Folder name', 'files.newFolderCreate': 'Create', 'files.newFolderError': 'The folder could not be created. Try again.',
  'files.uploaded': 'Uploaded.',
  'files.kind.all': 'All',
  'files.kind.image': 'Images',
  'files.kind.video': 'Video',
  'files.kind.pdf': 'PDF',
  'files.kind.design': 'Design',
  'files.kind.other': 'Other',
  'assets.tagline': 'Photos, videos and documents of your brand, and what you upload.', 'assets.deliveriesTagline': 'Everything we delivered and you approved.',
  'assets.docs': 'Brand documents',
  'assets.docsSub': 'Hosted pages and decks',
  'assets.document': 'Document',
  'assets.published': 'Published',
  'assets.draft': 'Draft',
  'files.root': 'All files',
  'files.none': 'No files yet. Upload the first ones.',
  'files.upload': 'Upload', 'files.uploadFolder': 'Upload a folder', 'att.remove': 'Remove {name}', 'att.removeAsk': 'Remove «{name}» from this request? It goes to the trash for 30 days.', 'lib.dropHere': 'Drop files or folders here to upload them', 'files.uploadingN': 'File {i} of {n}', 'files.uploadedN': '{n} files uploaded.',
  'files.uploadError': 'The upload failed. Try again.',
  'files.previewError': 'This file cannot be previewed. Download it instead.',
  'status.active': 'Active',
  'status.archived': 'Archived',
  'admin.brands.title': 'Brands',
  'admin.brands.archive': 'Archive',
  'admin.brands.activate': 'Activate',
  'admin.brands.confirmArchive': 'Its team keeps access to its files, but it moves out of the active list and stops receiving work.',
  'admin.brands.confirmActivate': 'Activate {name}?',
  'admin.brands.all': 'All',
  'admin.brands.count': '{n} brands',
  'admin.brands.summary': '{active} active of {total}.',
  'admin.brands.search': 'Search brands or groups',
  'admin.brands.statusFilter': 'Status',
  'admin.brands.kindFilter': 'Kind',
  'admin.brands.groupsAndBrands': 'Groups and brands',
  'admin.brands.groupsOnly': 'Groups only',
  'admin.brands.colBrand': 'Brand',
  'admin.brands.colKind': 'Kind',
  'admin.brands.colFrom': 'Migrated from',
  'admin.brands.colStatus': 'Status',
  'admin.brands.colCity': 'City', 'admin.brands.noCity': 'Bogotá (default)',
  'admin.brands.brand': 'Brand',
  'admin.brands.newInApp': 'New in app',
  'admin.brands.expand': 'Expand',
  'admin.brands.collapse': 'Collapse',
  'admin.brands.confirmArchiveTitle': 'Archive {name}?',
  'admin.brands.src.brands': 'brands',
  'admin.brands.src.orbit': 'orbit',
  'admin.brands.src.brief': 'brief',
  'admin.brands.src.brandbook': 'Brand book',
  'noaccess.title': 'Your account is not connected to a brand yet',
  'noaccess.signedAs': 'You are signed in as',
  'noaccess.noBrand': ', but no brand has been shared with this email.',
  'noaccess.whatToDo': 'What to do',
  'noaccess.body': 'Ask the owner of your brand account to invite this email, or write to Nicolas and he will connect you.',
  'noaccess.otherAccount': 'Use another account',
  'login.kicker': 'The Braindy app',
  'login.hero1': 'Your brand,',
  'login.hero2': 'remembered.',
  'login.heroBody': 'What was delivered, published and what comes next, in one place and signed by NickMark. No tools to learn: you approve, the work gets done.',
  'login.brainsAlt': 'Researcher, Marketer, Creator and Builder',
  'login.studioAlt': 'NickMark and his four Brains working in the Braindy studio in San Francisco', 'login.studioLive': 'Live from San Francisco',
  'login.line1': 'Made by NickMark.',
  'login.line2': 'Powered by his Brains.',
  'login.title1': 'Sign in to Br',
  'login.title2': 'ndy',
  'login.subtitle': 'Use the email Braindy invited you with.',
  'login.google': 'Continue with Google',
  'login.orEmail': 'or with email',
  'login.email': 'Email',
  'login.emailPlaceholder': 'you@yourcompany.com',
  'login.password': 'Password',
  'login.passwordPlaceholder': 'Your password',
  'login.forgot': 'Forgot password?',
  'login.forgotNeedsEmail': 'Write your email first.',
  'login.forgotSent': 'If that email has an account, a reset link is on its way.',
  'login.sendLink': 'Email me a sign-in link', 'login.linkHint': 'Works with any email, no password.', 'login.usePassword': 'Use a password', 'login.useLink': 'Get a link by email instead', 'login.linkSentTitle': 'Check your inbox', 'login.linkSent': 'We sent a sign-in link to {email}. Open it on this device to come in. If you do not see it, check junk mail.', 'login.linkOther': 'Use another email', 'login.linkConfirm': 'Confirm the email you got the link at to come in.', 'login.linkFinish': 'Come in', 'login.linkError': 'That link expired or was already used. Ask for a new one.', 'team.linkSent': 'We emailed {email} a link to come in.', 'team.resend': 'Resend link',
  'login.submit': 'Sign in',
  'login.error': 'We could not sign you in. Check your details and try again.',
  'login.invite': 'Accounts are created by invitation. Need access?',
  'login.writeNicolas': 'Write to Nicolas',
} as const;

export const en = { ...baseEn, ...proposalsEn, ...requestsEn, ...teamHomeEn, ...accessEn, ...reviewEn, ...onboardingEn, ...contractEn, ...billingEn, ...uxEn, ...brainEn, ...polishEn, ...criterioEn, ...studioEn, ...linksEn, ...brandEditEn, ...costEn, ...planEn, ...planFormEn, ...homeGridEn, ...whatsappEn, ...pwaEn, ...alertEn, ...appsViewEn, ...sitePanelEn, ...calendarEn, ...socialStatsEn, ...webStatsEn, ...adStatsEn, ...searchStatsEn, ...commentEditEn, ...aiHealthEn, ...qualityEn, ...outcomeEn, ...requestFilterEn, ...askPanelEn, ...requestsEmptyEn, ...cricketEn, ...brainMapEn, ...brainLoopEn, ...brainToolsEn, ...viewerEn, ...reuseEn, ...versionEn, ...adminNavEn, ...waAccessEn, ...logoDlEn, ...helpEn, ...resEn, ...wishEn, ...groupHomeEn, ...pageHeadEn, ...planProposalEn, ...karolEn, ...canDoEn, ...usageEn, ...menuEn, ...uxCompEn, ...pautaEn, ...cuentasEn, ...pagosEn, ...cuentaTabEn, ...releaseEn, ...todayEn, ...brandsAdminEn, ...libraryEn, ...guideEn, ...wrapEn, ...creditsEn, ...topUpEn, ...catalogEn, ...publishEn, ...toolsEn, ...agentPriceEn, ...voiceEn, ...credFormEn, ...intakeEn, ...cardsEn, ...seasonEn } as const;

export type StringKey = keyof typeof en;

const baseEs: Record<keyof typeof baseEn, string> = {
  'nav.brand': 'Mi marca',
  'nav.orders': 'Pedidos', 'nav.deliveries': 'Entregas', 'nav.deliveriesShort': 'Entregas', 'nav.reportShort': 'Resultados', 'sub.identity': 'Identidad', 'sub.essence': 'Esencia', 'sub.visual': 'Visual', 'sub.docs': 'Documentos', 'sub.research': 'Investigación', 'sub.files': 'Archivos', 'sub.apps': 'Apps / Web', 'sub.kit': 'Kit de marca', 'sub.deliveries': 'Entregas', 'sub.library': 'Biblioteca', 'sub.sites': 'Sitios y apps', 'sub.agents': 'Agentes', 'sub.strategy': 'Estrategia', 'sub.stats': 'Estadísticas', 'sub.socialCal': 'Calendario de redes',
  'nav.assets': 'Mis archivos',
  'nav.ask': 'Pedir algo',
  'nav.requests': 'Pedidos',
  'nav.accesses': 'Apps de terceros',
  'nav.brands': 'Marcas',
  'nav.team': 'Equipo',
  'common.signOut': 'Cerrar sesión',
  'common.useSuggestion': 'Usar la sugerencia',
  'common.loading': 'Cargando',
  'common.comingPhase': 'Llega en la fase {n}.',
  'common.copy': 'Copiar',
  'brand.pantoneApprox': 'Pantone más cercano (aproximado): confírmalo con la guía impresa',
  'common.copied': 'Copiado', 'common.showAll': 'Ver todos ({n})', 'common.showLess': 'Ver menos',
  'common.download': 'Descargar',
  'common.open': 'Abrir',
  'brand.tapToZoom': 'Ampliar',
  'common.cancel': 'Cancelar',
  'common.search': 'Buscar',
  'brand.switch': 'Marca',
  'brand.choose': 'Elige una marca',
  'brand.search': 'Buscar marcas',
  'brand.searchN': 'Buscar en {n} marcas',
  'brand.noMatch': 'Ninguna marca coincide.',
  'brand.recent': 'Recientes',
  'brand.admin': 'Admin de Braindy',
  'nav.sections': 'Secciones de la marca',
  'nav.account': 'Menú de cuenta',
  'role.admin': 'Admin',
  'role.client': 'Cliente',
  'brand.none': 'No hay una marca seleccionada.',
  'brand.logos': 'Logos',
  'brand.colors': 'Colores',
  'brand.typography': 'Tipografía',
  'brand.fontDownload': 'Descargar fuente', 'brand.fontAdobe': 'Activar en Adobe Fonts', 'brand.fontFind': 'Buscar dónde descargarla',
  'lb.image': 'Imagen', 'lb.download': 'Descargar', 'lb.close': 'Cerrar', 'lb.prev': 'Anterior', 'lb.next': 'Siguiente',
  'files.uploadsName': 'Subidos por tu equipo', 'files.approvedName': 'Entregas aprobadas', 'fa.none': 'Tu cliente no ve ninguna de estas carpetas. Solo ve lo que sube.', 'fa.asClient': 'Ver como cliente', 'fa.asClientOn': 'Estás viendo como tu cliente: esto es exactamente lo que ve.', 'fa.exitClient': 'Volver a mi vista', 'files.folderRename': 'Renombrar carpeta', 'files.folderTrash': 'Carpeta a la papelera', 'files.folderTrashConfirm': '¿Mandar «{name}» y todo lo que tiene a la papelera? Solo en Braindy: Drive no cambia. Puedes recuperar los archivos durante 30 días.', 'fa.clientSees': 'El cliente ve {n} de {m} carpetas', 'fa.showAll': 'Mostrar todas', 'fa.hideAll': 'Ocultar todas', 'fa.hideAllConfirm': '¿Ocultar todas las carpetas al cliente? Puedes volver a mostrarlas cuando quieras.', 'fa.on': 'El cliente la ve', 'fa.off': 'Oculta al cliente', 'fa.toggleLabel': 'Visible para el cliente: {name}', 'fa.onHint': 'El cliente ve esta carpeta. Toca para ocultarla.', 'fa.offHint': 'Oculta al cliente. Toca para mostrársela.', 'fa.root': 'Archivos sueltos', 'fa.error': 'No se pudo guardar. Intenta de nuevo.', 'fa.hiddenTag': 'oculta al cliente',
  'bf.title': 'Documentos de marca', 'bf.sub': 'El manual de marca y todo lo que creamos en torno a la marca.', 'files.delete': 'Borrar', 'files.more': 'Más acciones', 'files.rename': 'Renombrar', 'files.renamePrompt': 'Nuevo nombre', 'files.share': 'Copiar enlace (7 días)', 'files.shareDone': 'Enlace copiado. Funciona 7 días.', 'files.move': 'Mover a…', 'files.moveTo': 'Mover a', 'files.moveBtn': 'Mover', 'files.moved': 'Movido.', 'files.rootFolder': 'Carpeta principal', 'files.zip': 'Descargar .zip', 'files.zipTooBig': 'Es demasiado para un .zip (máx. 2 GB). Elige menos archivos.', 'files.toTrash': 'Mover a la papelera', 'files.trash': 'Papelera', 'files.trashSub': 'Los archivos quedan aquí {days} días y luego se borran para siempre.', 'files.trashEmpty': 'La papelera está vacía.', 'files.restore': 'Recuperar', 'files.purge': 'Borrar para siempre', 'files.purgeConfirm': '¿Borrar «{name}» para siempre? No se puede deshacer.', 'files.back': 'Volver a archivos', 'files.dups': '{n} copias repetidas aquí (mismo nombre y peso).', 'files.dupsPick': 'Seleccionar las copias', 'files.everywhere': 'Todas las carpetas', 'files.inFolder': 'en {name}', 'files.uploadHere': 'Subir aquí', 'files.dropHere': 'Suelta los archivos para subirlos a {name}', 'files.actionError': 'Algo falló. Intenta de nuevo.', 'files.trashedN': '{n} a la papelera.', 'files.restoredN': '{n} recuperados.', 'files.purged': 'Borrado para siempre.', 'files.renamed': 'Nombre cambiado.', 'files.rangeHint': 'Truco: mantén Shift para marcar un rango completo.', 'files.sort': 'Ordenar', 'files.sort.name': 'Nombre A–Z', 'files.sort.new': 'Más recientes', 'files.sort.old': 'Más antiguos', 'files.sort.big': 'Más pesados', 'files.selected': '{n} seleccionados', 'files.selectAll': 'Seleccionar todos', 'files.clearSel': 'Cancelar', 'files.deleteSel': 'Borrar {n}', 'files.deleteSelConfirm': '¿Mover {n} archivos a la papelera? Puedes recuperarlos durante 30 días.', 'files.select': 'Seleccionar', 'files.deleteConfirm': '¿Mover «{name}» a la papelera? Puedes recuperarlo durante 30 días.', 'files.deleteError': 'No se pudo borrar el archivo. Intenta de nuevo.', 'bf.pin': 'Agregar a Mi marca', 'bf.pinned': 'En Mi marca', 'bf.unpin': 'Quitar de Mi marca', 'bf.unpinConfirm': '¿Quitar este documento de Mi marca? El archivo sigue en Archivos.',
  'bsec.title': 'Lo que esta marca puede usar', 'bsec.hint': 'Apaga una parte para todas las personas de la marca, por ejemplo Pedidos cuando termina el contrato. Inicio siempre queda.',
  'perm.profile': 'Qué puede ver', 'perm.all': 'Ve todo', 'perm.team': 'Equipo', 'perm.view': 'Solo ver', 'perm.custom': 'Personalizado', 'perm.allHint': 'Todo, incluidos Apps de terceros y Pagos. Puede invitar a su equipo.', 'perm.teamHint': 'Todo menos Apps de terceros y Pagos.', 'perm.viewHint': 'Mira la marca, archivos, apps, investigación y resultados. No pide ni aprueba.', 'perm.sections': 'Secciones', 'perm.billing': 'Pagos', 'perm.hint': 'Elige un perfil o toca cada sección para abrirla o cerrarla. Inicio siempre está abierto.', 'perm.groupHint': 'Este es un grupo: lo que des aquí vale para todas sus marcas. Para alguien de una sola marca, invítalo desde esa marca.', 'perm.error': 'No se pudo guardar el cambio. Intenta de nuevo.',
  'brand.voice': 'Voz',
  'brand.essence': 'Esencia',
  'brand.tone': 'Principios de tono',
  'brand.is': 'Sonamos',
  'brand.isNot': 'Nunca sonamos',
  'brand.empty': 'Este manual de marca todavía se está preparando.',
  'brand.group': 'Grupo',
  'brand.inGroup': 'Parte de {name}',
  'brand.children': 'Marcas de este grupo',
  'brand.childrenSub': '{n} marcas. Abre cualquiera, o trabaja con todo el grupo desde aquí.',
  'brand.heroLabel': 'Mi marca · Tu marca, recordada',
  'brand.openFiles': 'Abrir archivos de marca',
  'brand.onThisPage': 'En esta página',
  'brand.quickCopy': 'Copia rápida',
  'brand.logosSub': 'Cada versión, sobre cada fondo.',
  'brand.logoPrimary': 'Principal',
  'brand.logoSecondary': 'Secundario',
  'brand.logoIcon': 'Ícono',
  'brand.logoVariation': 'Variación',
  'brand.logoVariations': 'Otras versiones',
  'brand.ground.white': 'Sobre blanco',
  'brand.ground.dark': 'Sobre oscuro',
  'brand.ground.fog': 'Sobre gris claro',
  'brand.ground.mono': 'Una tinta',
  'brand.ground.checker': 'Transparente',
  'brand.changeGround': 'Cambiar fondo',
  'brand.imageCopied': 'Imagen copiada',
  'brand.linkCopied': 'Enlace copiado',
  'brand.colorsSub': '{n} colores de marca. Haz clic en un valor para copiarlo.',
  'brand.toConfirm': 'Por confirmar',
  'brand.toneBalance': 'Balance de tono',
  'brand.notSet': 'Sin definir',
  'brand.tradition': 'Tradición',
  'brand.modernity': 'Modernidad',
  'brand.intellect': 'Intelecto',
  'brand.emotion': 'Emoción',
  'brand.keyLanguage': 'Lenguaje clave',
  'brand.work': 'Trabajo aprobado',
  'brand.workSub': 'La referencia para lo que viene.',
  'assets.logodeck': 'Logo decks',
  'assets.marketmap': 'Market maps e investigación',
  'assets.file': 'Archivos',
  'assets.empty': 'Todavía no hay archivos aquí.',
  'files.title': 'Archivos',
  'files.name': 'Nombre',
  'files.type': 'Tipo',
  'files.size': 'Tamaño',
  'files.modified': 'Modificado',
  'files.search': 'Buscar archivos',
  'files.searchIn': 'Buscar en {name}',
  'files.filter': 'Filtrar por tipo',
  'files.view': 'Vista',
  'files.grid': 'Vista en cuadrícula',
  'files.listView': 'Vista en lista',
  'files.folders': 'Carpetas',
  'files.files': 'Archivos',
  'files.noMatch': 'Ningún archivo coincide.',
  'files.showMore': 'Ver {n} más', 'req.moreN': 'Ver {n} más', 'req.filter.all': 'Todas', 'req.filter.to_approve': 'Por aprobar', 'req.filter.in_production': 'En curso', 'req.filter.done': 'Entregadas',
  'files.uploadsHint': 'Aquí sube archivos tu equipo',
  'files.newFolder': 'Nueva carpeta', 'files.newFolderPh': 'Nombre de la carpeta', 'files.newFolderCreate': 'Crear', 'files.newFolderError': 'No se pudo crear la carpeta. Intenta de nuevo.',
  'files.uploaded': 'Subido.',
  'files.kind.all': 'Todo',
  'files.kind.image': 'Imágenes',
  'files.kind.video': 'Video',
  'files.kind.pdf': 'PDF',
  'files.kind.design': 'Diseño',
  'files.kind.other': 'Otros',
  'assets.tagline': 'Fotos, videos y documentos de tu marca, y lo que tú subes.', 'assets.deliveriesTagline': 'Todo lo que te entregamos y aprobaste.',
  'assets.docs': 'Documentos de marca',
  'assets.docsSub': 'Páginas y decks publicados',
  'assets.document': 'Documento',
  'assets.published': 'Publicado',
  'assets.draft': 'Borrador',
  'files.root': 'Todos los archivos',
  'files.none': 'Todavía no hay archivos. Sube los primeros.',
  'files.upload': 'Subir', 'files.uploadFolder': 'Subir carpeta', 'att.remove': 'Quitar {name}', 'att.removeAsk': '¿Quitar «{name}» de este pedido? Queda 30 días en la papelera.', 'lib.dropHere': 'Suelta aquí archivos o carpetas para subirlos', 'files.uploadingN': 'Archivo {i} de {n}', 'files.uploadedN': '{n} archivos subidos.',
  'files.uploadError': 'La subida falló. Intenta de nuevo.',
  'files.previewError': 'Este archivo no tiene vista previa. Descárgalo.',
  'status.active': 'Activa',
  'status.archived': 'Archivada',
  'admin.brands.title': 'Marcas',
  'admin.brands.archive': 'Archivar',
  'admin.brands.activate': 'Activar',
  'admin.brands.confirmArchive': 'Su equipo conserva el acceso a sus archivos, pero sale de la lista de activas y deja de recibir trabajo.',
  'admin.brands.confirmActivate': '¿Activar {name}?',
  'admin.brands.all': 'Todas',
  'admin.brands.count': '{n} marcas',
  'admin.brands.summary': '{active} activas de {total}.',
  'admin.brands.search': 'Buscar marcas o grupos',
  'admin.brands.statusFilter': 'Estado',
  'admin.brands.kindFilter': 'Tipo',
  'admin.brands.groupsAndBrands': 'Grupos y marcas',
  'admin.brands.groupsOnly': 'Solo grupos',
  'admin.brands.colBrand': 'Marca',
  'admin.brands.colKind': 'Tipo',
  'admin.brands.colFrom': 'Migrada desde',
  'admin.brands.colStatus': 'Estado',
  'admin.brands.colCity': 'Ciudad', 'admin.brands.noCity': 'Bogotá (por defecto)',
  'admin.brands.brand': 'Marca',
  'admin.brands.newInApp': 'Nueva en la app',
  'admin.brands.expand': 'Expandir',
  'admin.brands.collapse': 'Contraer',
  'admin.brands.confirmArchiveTitle': '¿Archivar {name}?',
  'admin.brands.src.brands': 'brands',
  'admin.brands.src.orbit': 'orbit',
  'admin.brands.src.brief': 'brief',
  'admin.brands.src.brandbook': 'Manual de marca',
  'noaccess.title': 'Tu cuenta todavía no está conectada a una marca',
  'noaccess.signedAs': 'Entraste como',
  'noaccess.noBrand': ', pero ninguna marca está compartida con este correo.',
  'noaccess.whatToDo': 'Qué hacer',
  'noaccess.body': 'Pide al responsable de tu marca que invite este correo, o escríbele a Nicolas y él te conecta.',
  'noaccess.otherAccount': 'Usar otra cuenta',
  'login.kicker': 'La app de Braindy',
  'login.hero1': 'Tu marca,',
  'login.hero2': 'recordada.',
  'login.heroBody': 'Lo entregado, lo publicado y lo que viene, en un solo lugar y firmado por NicoMarca. Sin herramientas que aprender: tú apruebas, el trabajo se hace.',
  'login.brainsAlt': 'Researcher, Marketer, Creator y Builder',
  'login.studioAlt': 'NicoMarca y sus cuatro Brains trabajando en el estudio de Braindy en San Francisco', 'login.studioLive': 'En vivo desde San Francisco',
  'login.line1': 'Lo hace NicoMarca.',
  'login.line2': 'Sus Brains lo aceleran.',
  'login.title1': 'Entra a Br',
  'login.title2': 'ndy',
  'login.subtitle': 'Usa el correo con el que Braindy te invitó.',
  'login.google': 'Continuar con Google',
  'login.orEmail': 'o con correo',
  'login.email': 'Correo',
  'login.emailPlaceholder': 'tu@tuempresa.com',
  'login.password': 'Contraseña',
  'login.passwordPlaceholder': 'Tu contraseña',
  'login.forgot': '¿Olvidaste tu contraseña?',
  'login.forgotNeedsEmail': 'Escribe primero tu correo.',
  'login.forgotSent': 'Si ese correo tiene cuenta, te llegará un enlace para cambiar la contraseña.',
  'login.sendLink': 'Enviarme un enlace para entrar', 'login.linkHint': 'Sirve con cualquier correo, sin contraseña.', 'login.usePassword': 'Usar contraseña', 'login.useLink': 'Mejor recibir un enlace por correo', 'login.linkSentTitle': 'Revisa tu correo', 'login.linkSent': 'Te enviamos un enlace para entrar a {email}. Ábrelo en este dispositivo. Si no lo ves, revisa el correo no deseado.', 'login.linkOther': 'Usar otro correo', 'login.linkConfirm': 'Confirma el correo en el que recibiste el enlace para entrar.', 'login.linkFinish': 'Entrar', 'login.linkError': 'Ese enlace venció o ya se usó. Pide uno nuevo.', 'team.linkSent': 'Le enviamos a {email} un enlace para entrar.', 'team.resend': 'Reenviar enlace',
  'login.submit': 'Entrar',
  'login.error': 'No pudimos iniciar tu sesión. Revisa tus datos e intenta de nuevo.',
  'login.invite': 'Las cuentas se crean por invitación. ¿Necesitas acceso?',
  'login.writeNicolas': 'Escríbele a Nicolas',
};

export const es: Record<StringKey, string> = { ...baseEs, ...proposalsEs, ...requestsEs, ...teamHomeEs, ...accessEs, ...reviewEs, ...onboardingEs, ...contractEs, ...billingEs, ...uxEs, ...brainEs, ...polishEs, ...criterioEs, ...studioEs, ...linksEs, ...brandEditEs, ...costEs, ...planEs, ...planFormEs, ...homeGridEs, ...whatsappEs, ...pwaEs, ...alertEs, ...appsViewEs, ...sitePanelEs, ...calendarEs, ...socialStatsEs, ...webStatsEs, ...adStatsEs, ...searchStatsEs, ...commentEditEs, ...aiHealthEs, ...qualityEs, ...outcomeEs, ...requestFilterEs, ...askPanelEs, ...requestsEmptyEs, ...cricketEs, ...brainMapEs, ...brainLoopEs, ...brainToolsEs, ...viewerEs, ...reuseEs, ...versionEs, ...adminNavEs, ...waAccessEs, ...logoDlEs, ...helpEs, ...resEs, ...wishEs, ...groupHomeEs, ...pageHeadEs, ...planProposalEs, ...karolEs, ...canDoEs, ...usageEs, ...menuEs, ...uxCompEs, ...pautaEs, ...cuentasEs, ...pagosEs, ...cuentaTabEs, ...releaseEs, ...todayEs, ...brandsAdminEs, ...libraryEs, ...guideEs, ...wrapEs, ...creditsEs, ...topUpEs, ...catalogEs, ...publishEs, ...toolsEs, ...agentPriceEs, ...voiceEs, ...credFormEs, ...intakeEs, ...cardsEs, ...seasonEs };
