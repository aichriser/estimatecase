export const maxCatalogBytes = 256 * 1024;
export const comparisonStatuses = [
  'match',
  'gap',
  'missing',
  'review',
] as const;
export const comparisonErrors = [
  'missing',
  'unsupported',
  'size',
  'unreadable',
  'limit',
  'missingCatalog',
  'unsupportedCatalog',
  'catalogSize',
  'invalidCatalog',
  'emptyRequirements',
] as const;

export type ComparisonError = (typeof comparisonErrors)[number];

export type CatalogFeature = {
  id: string | null;
  name: string;
  description: string;
  row: number;
};

export type TenderSource = {
  file: string;
  page: number | null;
  line: number;
  excerpt: string;
};

export type ComparisonItem = {
  source: TenderSource;
  status: (typeof comparisonStatuses)[number];
  reason:
    | 'sameText'
    | 'scopeDiff'
    | 'catalogDenies'
    | 'noEntry'
    | 'unclear'
    | 'multiple';
  candidates: CatalogFeature[];
};

export type ComparisonReport = {
  catalogFile: string;
  requirements: ComparisonItem[];
};

export const sampleRetention = { required: 365, standard: 90 };

const chineseTender = [
  '系统应支持单点登录。',
  `系统应支持审计日志导出，且保留至少${sampleRetention.required}天。`,
  '系统应支持离线签章。',
  '系统应按需对接第三方系统。',
].join('\n');

const chineseCatalog = [
  '功能编号,功能名称,功能描述',
  'SIGN-01,单点登录,支持单点登录。',
  `SIGN-02,审计日志导出,支持审计日志导出，保留${sampleRetention.standard}天。`,
  'SIGN-03,离线签章,不支持离线签章。',
].join('\n');

export function getComparisonSample(locale: string) {
  if (locale === 'zh')
    return { tender: chineseTender, catalog: chineseCatalog };

  return {
    tender: [
      'The system must support single sign-on.',
      `The system must support audit log export and retain logs for at least ${sampleRetention.required} days.`,
      'The system must support offline sealing.',
      'The system must integrate with third-party systems as needed.',
    ].join('\n'),
    catalog: [
      'id,name,description',
      'SIGN-01,Single sign-on,Supports single sign-on.',
      `SIGN-02,Audit log export,Supports audit log export with ${sampleRetention.standard}-day retention.`,
      'SIGN-03,Offline sealing,Does not support offline sealing.',
    ].join('\n'),
  };
}
