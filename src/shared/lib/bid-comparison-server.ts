import { parse } from 'csv-parse/sync';

import {
  effortRoles,
  maxCatalogBytes,
  type CatalogFeature,
  type CatalogIssue,
  type ComparisonItem,
  type ComparisonReport,
  type RoleHours,
  type TenderSource,
} from './bid-comparison';
import { BidUploadError, type readTender } from './bid-upload-server';

const headers = {
  id: ['功能编号', 'id'],
  name: ['功能名称', 'name'],
  description: ['功能描述', 'description'],
  aliases: ['别名', 'aliases'],
  basis: ['估算依据', 'estimate_basis'],
};
const effortHeaders = [
  ['人力最少', 'coordination_min'],
  ['人力最多', 'coordination_max'],
  ['开发最少', 'development_min'],
  ['开发最多', 'development_max'],
  ['测试最少', 'testing_min'],
  ['测试最多', 'testing_max'],
];

export async function readCatalog(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || !value.size) {
    throw new BidUploadError('missingCatalog', 400);
  }
  if (!/\.csv$/i.test(value.name))
    throw new BidUploadError('unsupportedCatalog', 415);
  if (value.size > maxCatalogBytes)
    throw new BidUploadError('catalogSize', 413);

  try {
    const csv = new TextDecoder('utf-8', { fatal: true }).decode(
      await value.arrayBuffer()
    );
    const [header = [], ...rows] = parse(csv, {
      bom: true,
      relax_column_count: true,
      max_record_size: 5_000,
    }) as string[][];
    const columns = header.map((cell) => cell.trim().toLowerCase());
    const indices = (keys: string[]) =>
      columns.flatMap((column, index) =>
        keys.includes(column) ? [index] : []
      );
    const id = indices(headers.id);
    const name = indices(headers.name);
    const description = indices(headers.description);
    const aliases = indices(headers.aliases);
    const basis = indices(headers.basis);
    const hours = effortHeaders.map(indices);
    if (
      name.length !== 1 ||
      description.length !== 1 ||
      [id, aliases, basis, ...hours].some((column) => column.length > 1) ||
      (hours.some((column) => column.length) &&
        [...hours, basis].some((column) => !column.length))
    ) {
      throw new Error('Invalid columns');
    }

    const seen = new Set<string>();
    const features: CatalogFeature[] = rows.flatMap((row, index) => {
      if (row.every((cell) => !cell.trim())) return [];
      const invalid = (issue: CatalogIssue) =>
        new BidUploadError('invalidCatalog', 422, { row: index + 2, issue });
      if (
        row.length !== header.length ||
        !row[name[0]].trim() ||
        !row[description[0]].trim()
      ) {
        throw invalid('incompleteRow');
      }
      const featureId = row[id[0]]?.trim() || null;
      if (featureId) {
        const key = featureId.normalize('NFKC').toLowerCase();
        if (seen.has(key)) throw invalid('duplicateId');
        seen.add(key);
      }
      const names = row[aliases[0]]
        ?.split('|')
        .map((name) => name.trim())
        .filter(Boolean);
      const evidence = row[basis[0]]?.trim();
      const hourCells = hours.map(([column]) => row[column]?.trim() ?? '');
      let effort: CatalogFeature['effort'];
      if (evidence || hourCells.some(Boolean)) {
        const values = hourCells.map(Number);
        if (
          !evidence ||
          hourCells.some(
            (cell, position) =>
              !/^\d+(?:\.\d{1,2})?$/.test(cell) || values[position] > 100_000
          ) ||
          values[0] > values[1] ||
          values[2] > values[3] ||
          values[4] > values[5]
        ) {
          throw invalid('invalidEffort');
        }
        effort = {
          basis: evidence,
          hours: {
            coordination: { min: values[0], max: values[1] },
            development: { min: values[2], max: values[3] },
            testing: { min: values[4], max: values[5] },
          },
        };
      }
      return [
        {
          id: featureId,
          name: row[name[0]],
          description: row[description[0]],
          row: index + 2,
          ...(names?.length ? { aliases: names } : {}),
          ...(effort ? { effort } : {}),
        },
      ];
    });
    if (!features.length || features.length > 300)
      throw new Error('Invalid row count');
    return { file: value.name, features };
  } catch (error) {
    if (error instanceof BidUploadError) throw error;
    throw new BidUploadError('invalidCatalog', 422);
  }
}

const enumeration =
  /^\s*(?:[★☆▲△•●▪*－-]+\s*|(?:\d+(?:\.\d+)*|[一二三四五六七八九十]+)[、.．)）]\s*)+/u;
const heading =
  /^(?:第.{1,8}[章节部分]|(?:功能|技术|业务|系统|软件)(?:需求|要求|规格)[：:]?$|(?:functional|technical|software) requirements:?$)/iu;
const procurement =
  /^(?:投标截止|开标时间|投标保证金|招标人[：:]|项目编号|采购预算|联系人[：:]|tender deadline|submission deadline|bid bond|opening time)/iu;
const requirement =
  /^(?:(?:系统|平台|软件|产品|方案)[\s，,:：]*)?(?:须|应|需|必须|支持|提供|具备|允许|实现|包含|对接|记录|可|不得|不允许)|^(?:(?:the )?(?:system|software|platform|solution)\s+)?(?:must|shall|should|requires?|supports?|provides?|allows?|enables?|records?)\b/iu;
const vague =
  /按需|视情况|适当|待确认|另行确认|必要时|相关功能|as needed|where applicable|to be (?:agreed|confirmed)|if required/iu;
const negative =
  /^(?:不支持|无法支持|暂不支持|不提供|不具备|未实现|does not support\s+|not supported[: ]+|unsupported[: ]+)/iu;
const restriction =
  /仅限|仅支持|只支持|不支持|除外|仅适用|\bonly\b|\bexcept\b|\bexcluding\b|does not support/iu;
const statement = /[^。！？；!?;]+[。！？；!?;]?/gu;
const mandatory = /^\s*[★*]|必须|不得|不允许|\b(?:must|shall)\b/iu;

function retention(text: string) {
  const match =
    /^(.+?)[,，]?(?:且)?保留(至少|不少于|不低于)?(\d+)天$/u.exec(text) ??
    /^(.+?)andretainlogsfor(atleast)(\d+)days$/u.exec(text);
  const duration = /^(.+?)with(\d+)-dayretention$/u.exec(text);
  const days = Number(match?.[3] ?? duration?.[2]);
  const scope = match?.[1] ?? duration?.[1];
  return scope && Number.isSafeInteger(days)
    ? { scope, days, minimum: Boolean(match?.[2]) }
    : null;
}

function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(enumeration, '')
    .replace(
      /^(?:系统|平台|软件|产品|方案)\s*(?=应|须|需|必须|支持|提供|具备)/u,
      ''
    )
    .replace(/^(?:应当|必须|需要|应|须|需)\s*/u, '')
    .replace(/^(?:支持|提供|具备|实现|允许)\s*/u, '')
    .replace(
      /^(?:(?:the )?(?:system|software|platform|solution)\s+)?(?:must|shall|should|requires?|supports?|provides?|allows?)\s+/u,
      ''
    )
    .replace(/^(?:supports?|provides?|allows?)\s+/u, '')
    .replace(/[。！？；.!?;]+$/u, '')
    .replace(/\s+/gu, '');
}

function tokens(text: string) {
  return new Set(
    text.match(/[a-z0-9]+|\p{Script=Han}+/gu)?.flatMap((part) => {
      if (/^[a-z0-9]+$/u.test(part)) return [part];
      const characters = [...part];
      return characters
        .slice(1)
        .map((character, index) => characters[index] + character);
    }) ?? []
  );
}

function extractRequirements(
  tender: Awaited<ReturnType<typeof readTender>>,
  names: Set<string>
) {
  return tender.pages.flatMap((page, pageIndex) => {
    const lines = page.split(/\r\n|\r|\n/);
    const sources: TenderSource[] = [];
    for (let index = 0; index < lines.length; index++) {
      let line = lines[index];
      const start = index;
      const stripped = line.trim().replace(enumeration, '');
      if (heading.test(stripped) || procurement.test(stripped)) continue;
      while (
        tender.isPdf &&
        requirement.test(stripped) &&
        !/[。！？；.!?;]\s*$/u.test(line) &&
        index + 1 < lines.length
      ) {
        const next = lines[index + 1].trim();
        const left = normalize(line);
        const right = normalize(next);
        const joined = left + right;
        const joinsName = [...names].some(
          (name) =>
            name.length >= 2 &&
            joined.includes(name) &&
            !left.includes(name) &&
            !right.includes(name)
        );
        const continuesCondition =
          /^(?:且|并|以及|其中|同时|不少于|不低于|至少|and\b|with\b|for at least\b)/iu.test(
            next
          );
        if (
          !next ||
          enumeration.test(next) ||
          (!continuesCondition && (requirement.test(next) || !joinsName)) ||
          heading.test(next) ||
          procurement.test(next)
        )
          break;
        line += '\n' + lines[++index];
      }
      for (const part of line.match(statement) ?? []) {
        const excerpt = part.trim();
        const content = excerpt.replace(enumeration, '').trim();
        if (!requirement.test(content) && !names.has(normalize(content)))
          continue;
        sources.push({
          file: tender.file,
          page: tender.isPdf ? pageIndex + 1 : null,
          line: start + 1,
          excerpt,
          ...(tender.kind ? { kind: tender.kind } : {}),
          ...(tender.ocrPages?.includes(pageIndex + 1)
            ? { ocr: true as const }
            : {}),
          ...(start < index ? { endLine: index + 1 } : {}),
        });
      }
    }
    return sources;
  });
}

function summarizeEffort(
  requirements: ComparisonItem[]
): ComparisonReport['effort'] {
  const items = new Map<number, ComparisonReport['effort']['items'][number]>();
  let unestimated = 0;
  for (const [
    index,
    { status, candidates, source },
  ] of requirements.entries()) {
    if (status !== 'gap' && status !== 'missing') continue;
    const [feature] = candidates;
    if (!feature?.effort || candidates.length !== 1) {
      unestimated++;
      continue;
    }
    const item = items.get(feature.row) ?? {
      feature,
      ...feature.effort,
      requirementLines: [],
      requirementNumbers: [],
    };
    item.requirementLines.push(source.line);
    item.requirementNumbers.push(index + 1);
    items.set(feature.row, item);
  }
  const roles: RoleHours = {
    coordination: { min: 0, max: 0 },
    development: { min: 0, max: 0 },
    testing: { min: 0, max: 0 },
  };
  const total = { min: 0, max: 0 };
  for (const bound of ['min', 'max'] as const) {
    for (const role of effortRoles) {
      let hundredths = 0;
      for (const item of items.values())
        hundredths += Math.round(item.hours[role][bound] * 100);
      roles[role][bound] = hundredths / 100;
      total[bound] += hundredths;
    }
    total[bound] /= 100;
  }
  return { items: [...items.values()], roles, total, unestimated };
}

export function compareTender(
  tender: Awaited<ReturnType<typeof readTender>>,
  catalog: Awaited<ReturnType<typeof readCatalog>>,
  allowEmpty = false
): ComparisonReport {
  const features = catalog.features.map((feature) => {
    const name = normalize(feature.name.trim());
    const description = feature.description.trim();
    return {
      feature,
      name,
      names: [name, ...(feature.aliases ?? []).map(normalize)]
        .filter(Boolean)
        .sort((a, b) => b.length - a.length),
      tokens: tokens(feature.name.toLowerCase()),
      description,
      normalized: normalize(description),
      clauses: description
        .split(/[。；;\n]+/u)
        .map((part) => normalize(part.trim())),
    };
  });
  const requirements = extractRequirements(
    tender,
    new Set(features.flatMap(({ names }) => names))
  );
  if (!requirements.length && !allowEmpty)
    throw new BidUploadError('emptyRequirements', 422);
  if (requirements.length > 150) throw new BidUploadError('limit', 422);

  const results = requirements
    .map((source): ComparisonItem => {
      const claim = normalize(source.excerpt);
      const direct = features.filter(
        ({ names, normalized, clauses }) =>
          normalized === claim ||
          clauses.includes(claim) ||
          names.some((name) => name.length >= 2 && claim.includes(name))
      );
      const words = tokens(source.excerpt.toLowerCase());
      const similar = direct.length
        ? direct
        : features.filter(({ tokens: featureTokens }) => {
            const shared = [...featureTokens].filter((token) =>
              words.has(token)
            ).length;
            return shared >= 2 && shared / featureTokens.size >= 0.65;
          });
      const candidates = similar.map(({ feature }) => feature);
      if (vague.test(source.excerpt))
        return { source, candidates, status: 'review', reason: 'unclear' };
      if (similar.length > 1)
        return { source, candidates, status: 'review', reason: 'multiple' };
      const candidate = similar[0];
      if (!candidate)
        return { source, candidates, status: 'missing', reason: 'noEntry' };
      const alias = candidate.names.find((name) => claim.includes(name));
      const canonical = alias ? claim.replace(alias, candidate.name) : claim;
      const explicitlyUnsupported = candidate.description
        .split(/[。；;\n]+/u)
        .some((part) => {
          const statement = part.trim();
          return (
            negative.test(statement) &&
            normalize(statement.replace(negative, '')) === canonical
          );
        });
      if (explicitlyUnsupported)
        return {
          source,
          candidates,
          status: 'missing',
          reason: 'catalogDenies',
        };
      if (
        !restriction.test(candidate.description) &&
        (candidate.normalized === canonical ||
          candidate.clauses.includes(canonical))
      ) {
        return { source, candidates, status: 'match', reason: 'sameText' };
      }
      const required = retention(canonical);
      const offered = retention(candidate.normalized);
      if (
        required &&
        offered &&
        required.minimum &&
        required.scope === offered.scope &&
        required.scope === candidate.name &&
        !restriction.test(candidate.description)
      ) {
        return offered.days >= required.days
          ? { source, candidates, status: 'match', reason: 'thresholdMet' }
          : { source, candidates, status: 'gap', reason: 'thresholdGap' };
      }
      return { source, candidates, status: 'gap', reason: 'scopeDiff' };
    })
    .map((item) =>
      mandatory.test(item.source.excerpt) ? { ...item, mandatory: true } : item
    );
  return {
    catalogFile: catalog.file,
    requirements: results,
    ...(tender.ocrPages ? { ocrPages: tender.ocrPages } : {}),
    ...(tender.ocrUnreadablePages
      ? { ocrUnreadablePages: tender.ocrUnreadablePages }
      : {}),
    effort: summarizeEffort(results),
    recommendation: results.some(
      (item) => item.mandatory && item.status !== 'match'
    )
      ? 'resolveMandatory'
      : tender.ocrUnreadablePages?.length ||
          results.some((item) => item.status !== 'match')
        ? 'reviewGaps'
        : 'confirmScope',
  };
}

const interviewSignals = {
  missingMaterial:
    /(?:缺少|缺失|尚未提供|未提供|待提供|待补充|需补充).{0,20}(?:资料|文档|材料|字典|样例|样本|清单)|(?:资料|文档|材料|字典|样例|样本|清单).{0,12}(?:缺失|待提供|未提供|待补充|尚未收到)|\b(?:missing|awaiting|not yet provided)\b.{0,32}\b(?:documents?|samples?|specifications?|dictionary|materials?)\b/iu,
  unconfirmedInterface:
    /(?:接口|API|对接).{0,18}(?:待确认|未确认|待定|未定|尚未确定)|(?:待确认|未确认).{0,12}(?:接口|API|对接)|\b(?:api|interface|integration)\b.{0,32}\b(?:unconfirmed|pending|not confirmed|to be confirmed)\b/iu,
  schedule:
    /(?:延期|推迟|影响工期|影响上线|工期待定|工期未定|上线日期待定|延长工期)|\b(?:schedule impact|delivery delay|delayed|postponed|affect(?:s)? the schedule|timeline (?:is )?at risk)\b/iu,
};
const interviewDenial =
  /^(?:(?:(?:系统|平台|软件|方案)\s*)?(?:暂不支持|明确不支持|目前不支持|不支持|不提供|无法支持)|(?:(?:the )?(?:system|platform|software|solution)\s+)?(?:does not support|cannot support|will not support)\s+)/iu;
const clearedSchedule =
  /(?:不影响工期|不影响上线|不会延期|无需延期)|\b(?:does not|will not|won't) (?:affect the schedule|delay delivery)\b|\bno (?:schedule impact|delivery delay)\b/iu;

export function reviewInterview(
  document: Awaited<ReturnType<typeof readTender>>,
  catalog: Awaited<ReturnType<typeof readCatalog>>,
  tenderItems: ComparisonItem[]
): NonNullable<ComparisonReport['interview']> {
  const scope = (text: string) => normalize(text).split(/[,，]/u)[0];
  const targets = tenderItems.map(({ source, candidates }) => ({
    source,
    claim: normalize(source.excerpt),
    names: candidates
      .flatMap(({ name, aliases }) => [name, ...(aliases ?? [])])
      .map(normalize)
      .filter((name) => name.length >= 2),
  }));
  const alerts: NonNullable<ComparisonReport['interview']>['alerts'] = [];
  const rows = document.pages[0].split(/\r\n|\r|\n/u);
  for (const [index, row] of rows.entries()) {
    for (const excerpt of (row.match(statement) ?? []).map((part) =>
      part.trim()
    )) {
      const content = excerpt
        .replace(enumeration, '')
        .replace(/^(?:访谈[：:]|interview:\s*)/iu, '')
        .trim();
      const claim = normalize(content);
      const refusal = interviewDenial.test(content);
      const deniedScope = scope(content.replace(interviewDenial, ''));
      const offered = retention(claim);
      const related = targets.filter(
        ({ claim: target, names }) =>
          (refusal && scope(target) === deniedScope) ||
          (offered && retention(target)?.scope === offered.scope) ||
          names.some((name) => claim.includes(name) && target.includes(name))
      );
      const interview = {
        file: document.file,
        line: index + 1,
        page: null,
        excerpt,
      };
      const conflicts = related.filter(({ claim: target }) => {
        if (vague.test(content)) return false;
        if (
          refusal &&
          deniedScope === (retention(target)?.scope ?? scope(target))
        )
          return true;
        const required = retention(target);
        return (
          offered &&
          required?.minimum &&
          required.scope === offered.scope &&
          !offered.minimum &&
          offered.days < required.days
        );
      });
      for (const { source: tender } of conflicts)
        alerts.push({ type: 'conflict', interview, tender });
      for (const type of Object.keys(
        interviewSignals
      ) as (keyof typeof interviewSignals)[]) {
        if (
          interviewSignals[type].test(content) &&
          (type !== 'schedule' || !clearedSchedule.test(content))
        )
          alerts.push({
            type,
            interview,
            ...(related.length === 1 ? { tender: related[0].source } : {}),
          });
      }
      if (alerts.length > 150) throw new BidUploadError('limit', 422);
    }
  }
  return {
    file: document.file,
    requirements: compareTender(document, catalog, true).requirements,
    alerts,
  };
}
