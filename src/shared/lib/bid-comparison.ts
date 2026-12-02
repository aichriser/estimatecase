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
  'ocrLimit',
  'ocrFailed',
  'ocrBusy',
  'ocrUnreadable',
] as const;

export type ComparisonError = (typeof comparisonErrors)[number];

export const effortRoles = ['coordination', 'development', 'testing'] as const;
export const catalogIssues = [
  'incompleteRow',
  'duplicateId',
  'invalidEffort',
] as const;
export type CatalogIssue = (typeof catalogIssues)[number];
export type HourRange = { min: number; max: number };
export type RoleHours = Record<(typeof effortRoles)[number], HourRange>;

export type CatalogFeature = {
  id: string | null;
  name: string;
  description: string;
  row: number;
  aliases?: string[];
  effort?: { hours: RoleHours; basis: string };
};

export type TenderSource = {
  file: string;
  page: number | null;
  line: number;
  excerpt: string;
  kind?: 'word';
  endLine?: number;
  ocr?: true;
};

export type ComparisonItem = {
  source: TenderSource;
  status: (typeof comparisonStatuses)[number];
  reason:
    | 'sameText'
    | 'thresholdMet'
    | 'thresholdGap'
    | 'scopeDiff'
    | 'catalogDenies'
    | 'noEntry'
    | 'unclear'
    | 'multiple';
  candidates: CatalogFeature[];
  mandatory?: boolean;
};

export type ComparisonReport = {
  catalogFile: string;
  requirements: ComparisonItem[];
  ocrPages?: number[];
  ocrUnreadablePages?: number[];
  effort: {
    items: Array<{
      feature: CatalogFeature;
      basis: string;
      hours: RoleHours;
      requirementLines: number[];
      requirementNumbers: number[];
    }>;
    unestimated: number;
    roles: RoleHours;
    total: HourRange;
  };
  recommendation: 'resolveMandatory' | 'reviewGaps' | 'confirmScope';
};

export const sampleRetention = { required: 365, standard: 90 };

export function getCatalogTemplate(locale: string) {
  return locale === 'zh'
    ? '功能编号,功能名称,功能描述,别名,人力最少,人力最多,开发最少,开发最多,测试最少,测试最多,估算依据'
    : 'id,name,description,aliases,coordination_min,coordination_max,development_min,development_max,testing_min,testing_max,estimate_basis';
}

const chineseTender = [
  '系统应支持单点登录。',
  `系统应支持审计日志导出，且保留至少${sampleRetention.required}天。`,
  '系统应支持离线签章。',
  '系统应按需对接第三方系统。',
].join('\n');

const chineseCatalog = [
  getCatalogTemplate('zh'),
  'SIGN-01,单点登录,支持单点登录。,SSO,,,,,,,',
  `SIGN-02,审计日志导出,支持审计日志导出，保留${sampleRetention.standard}天。,,2,4,8,16,3,6,样例依据：审计日志留存扩容`,
  'SIGN-03,离线签章,不支持离线签章。,,,,,,,,',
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
      getCatalogTemplate('en'),
      'SIGN-01,Single sign-on,Supports single sign-on.,SSO,,,,,,,',
      `SIGN-02,Audit log export,Supports audit log export with ${sampleRetention.standard}-day retention.,,2,4,8,16,3,6,Example basis: extending audit log retention`,
      'SIGN-03,Offline sealing,Does not support offline sealing.,,,,,,,,',
    ].join('\n'),
  };
}
