export const maxCatalogBytes = 256 * 1024;
export const maxInterviewBytes = 64 * 1024;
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
  'unsupportedInterview',
  'interviewSize',
  'invalidInterview',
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
  interview?: {
    file: string;
    requirements: ComparisonItem[];
    alerts: Array<{
      type:
        | 'conflict'
        | 'missingMaterial'
        | 'unconfirmedInterface'
        | 'schedule';
      interview: TenderSource;
      tender?: TenderSource;
    }>;
  };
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

export function getComparisonSample(locale: string) {
  if (locale === 'zh') {
    return {
      tender: [
        '系统应支持实时交易拦截。',
        '系统应支持审计日志导出，且保留至少365天。',
        '系统应支持跨账户团伙识别。',
        '系统应按需对接银行核心系统。',
      ].join('\n'),
      catalog: [
        getCatalogTemplate('zh'),
        'FRD-01,实时交易拦截,支持实时交易拦截。,,,,,,,,',
        'FRD-02,审计日志导出,支持审计日志导出，保留90天。,,2,4,8,16,3,6,样例依据：审计日志留存扩容',
        'FRD-03,跨账户团伙识别,不支持跨账户团伙识别。,,,,,,,,',
      ].join('\n'),
      interview: [
        '系统支持审计日志导出，保留180天。',
        '尚未提供脱敏交易样本。',
        '银行核心系统对接接口待确认。',
        '测试环境开通延期两周，影响上线。',
      ].join('\n'),
    };
  }
  return {
    tender: [
      'The system must support real-time transaction blocking.',
      'The system must support audit log export and retain logs for at least 365 days.',
      'The system must support cross-account fraud ring detection.',
      'The system must integrate with the core banking platform as needed.',
    ].join('\n'),
    catalog: [
      getCatalogTemplate('en'),
      'FRD-01,Real-time transaction blocking,Supports real-time transaction blocking.,,,,,,,,',
      'FRD-02,Audit log export,Supports audit log export with 90-day retention.,,2,4,8,16,3,6,Example basis: extending audit log retention',
      'FRD-03,Cross-account fraud ring detection,Does not support cross-account fraud ring detection.,,,,,,,,',
    ].join('\n'),
    interview: [
      'The system supports audit log export with 180-day retention.',
      'Missing anonymized transaction samples.',
      'The core banking interface is unconfirmed.',
      'The test environment is delayed by two weeks.',
    ].join('\n'),
  };
}
