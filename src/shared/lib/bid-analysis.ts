import example from '../../../prototypes/bid_estimator/example.json';

export const maxBidBytes = 4 * 1024 * 1024;
export const maxBidPages = 30;

export type BidError =
  | 'missing'
  | 'unsupported'
  | 'size'
  | 'unreadable'
  | 'limit';

export const sampleBid = [
  '对校内公文 PDF 提供电子签章和批量盖章。',
  '提供签章验签并显示签名验证结果。',
  '对接校内统一身份认证，实现单点登录。',
  '记录签章审计日志并支持日志导出。',
  '支持国产密码设备联调及专项验收。',
].join('\n');

export const sampleHourlyRate = 350;

const englishTerms: Record<string, string[]> = {
  'SIGN-01': ['electronic seal', 'electronic signature', 'batch seal'],
  'SIGN-02': ['signature verification', 'verify signatures'],
  'SIGN-03': ['single sign-on', 'unified identity'],
  'SIGN-04': ['audit log', 'log export'],
};

export type BidReport = ReturnType<typeof analyzeBid>;

export function analyzeBid(pages: string[], pdf: boolean) {
  const requirements = pages.flatMap((text, index) =>
    text.split(/\r\n|\r|\n/).flatMap((line, lineIndex) => {
      const excerpt = line.trim();
      if (!excerpt) return [];

      const source = {
        page: pdf ? index + 1 : null,
        line: lineIndex + 1,
        excerpt,
      };
      const normalized = excerpt.toLowerCase();
      const candidates = example.features.filter(({ id, terms }) =>
        [...terms, ...(englishTerms[id] ?? [])].some((term) =>
          normalized.includes(term)
        )
      );
      return (candidates.length ? candidates : [null]).map((feature) => ({
        source,
        catalog: feature && { id: feature.id, name: feature.name },
      }));
    })
  );

  const ids = new Set(
    requirements.flatMap(({ catalog }) => (catalog ? [catalog.id] : []))
  );
  const intervals = [...ids].flatMap((id) => {
    const samples = example.history
      .filter(({ feature_id }) => feature_id === id)
      .map(({ hours }) => hours);
    return samples.length >= 2
      ? [{ min: Math.min(...samples), max: Math.max(...samples) }]
      : [];
  });
  const cost = intervals.length
    ? {
        minHours: intervals.reduce(
          (total, interval) => total + interval.min,
          0
        ),
        maxHours: intervals.reduce(
          (total, interval) => total + interval.max,
          0
        ),
      }
    : null;

  return { requirements, cost };
}
