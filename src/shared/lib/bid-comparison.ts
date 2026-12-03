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

export type WorkPlanSection = {
  items: Array<{
    title: string;
    acceptance: string;
    basis: string;
    hours: RoleHours | null;
    requirementNumbers: number[];
  }>;
  roles: RoleHours;
  total: HourRange;
  unestimated: number;
};

export type WorkPlan =
  | { status: 'disabled' | 'unconfigured' | 'limit' | 'unavailable' }
  | { status: 'ready'; tender: WorkPlanSection; interview: WorkPlanSection };

export type ComparisonReport = {
  catalogFile: string;
  workPlan?: WorkPlan;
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
        '系统应支持授信申请身份欺诈核验。',
        '系统应支持授信反欺诈决策日志导出，且保留至少365天。',
        '系统应支持跨授信申请团伙识别。',
        '系统应按需对接授信审批系统。',
      ].join('\n'),
      catalog: [
        getCatalogTemplate('zh'),
        'FRD-01,授信申请身份欺诈核验,支持授信申请身份欺诈核验。,,,,,,,,',
        'FRD-02,授信反欺诈决策日志导出,支持授信反欺诈决策日志导出，保留90天。,,2,4,8,16,3,6,样例依据：授信反欺诈决策日志留存扩容',
        'FRD-03,跨授信申请团伙识别,不支持跨授信申请团伙识别。,,,,,,,,',
      ].join('\n'),
      interview: [
        '系统支持授信反欺诈决策日志导出，保留180天。',
        '尚未提供脱敏授信申请样本。',
        '授信审批系统对接接口待确认。',
        '授信审批联调环境开通延期两周，影响上线。',
      ].join('\n'),
    };
  }
  return {
    tender: [
      'The system must support credit application identity fraud screening.',
      'The system must support credit fraud decision log export and retain logs for at least 365 days.',
      'The system must support fraud ring detection across credit applications.',
      'The system must integrate with the credit approval system as needed.',
    ].join('\n'),
    catalog: [
      getCatalogTemplate('en'),
      'FRD-01,Credit application identity fraud screening,Supports credit application identity fraud screening.,,,,,,,,',
      'FRD-02,Credit fraud decision log export,Supports credit fraud decision log export with 90-day retention.,,2,4,8,16,3,6,Example basis: extending credit fraud decision log retention',
      'FRD-03,Fraud ring detection across credit applications,Does not support fraud ring detection across credit applications.,,,,,,,,',
    ].join('\n'),
    interview: [
      'The system supports credit fraud decision log export with 180-day retention.',
      'Missing anonymized credit application samples.',
      'The credit approval API is unconfirmed.',
      'The credit approval integration environment is delayed by two weeks.',
    ].join('\n'),
  };
}
