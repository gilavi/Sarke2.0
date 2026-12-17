// Latest video reference: report → risk → toolbox → checklist / PPE → incident → docs.
export const HOME_ACTIONS = [
  { key: 'report', label: 'androidHome.report', href: '/reports/new', image: require('../../assets/images/home-actions/06-report.png') },
  { key: 'risk', label: 'androidHome.risk', href: '/home-action?kind=risk', image: require('../../assets/images/home-actions/04-risk.png') },
  { key: 'toolbox', label: 'androidHome.toolbox', href: '/briefings/new', image: require('../../assets/images/home-actions/03-toolbox.png') },
  { key: 'checklist', label: 'androidHome.checklist', href: '/inspections/new', image: require('../../assets/images/home-actions/01-checklist.png') },
  { key: 'ppe', label: 'androidHome.ppe', href: '/home-action?kind=ppe', image: require('../../assets/images/home-actions/05-ppe.png') },
  { key: 'incident', label: 'androidHome.incident', href: '/incidents/new', image: require('../../assets/images/home-actions/02-incident.png') },
  { key: 'docs', label: 'androidHome.docs', href: '/home-action?kind=docs', image: require('../../assets/images/home-actions/07-docs.png') },
] as const;
