import { parse } from 'csv-parse/sync';

import {
  maxCatalogBytes,
  type CatalogFeature,
  type ComparisonItem,
  type ComparisonReport,
  type TenderSource,
} from './bid-comparison';
import { BidUploadError, type readTender } from './bid-upload-server';

const headers = {
  id: ['功能编号', 'id'],
  name: ['功能名称', 'name'],
  description: ['功能描述', 'description'],
};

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
    if (name.length !== 1 || description.length !== 1 || id.length > 1) {
      throw new Error('Invalid columns');
    }

    const features: CatalogFeature[] = rows.flatMap((row, index) => {
      if (row.every((cell) => !cell.trim())) return [];
      if (
        row.length !== header.length ||
        !row[name[0]].trim() ||
        !row[description[0]].trim()
      ) {
        throw new Error('Incomplete feature row');
      }
      return [
        {
          id: row[id[0]]?.trim() || null,
          name: row[name[0]],
          description: row[description[0]],
          row: index + 2,
        },
      ];
    });
    if (!features.length || features.length > 300)
      throw new Error('Invalid row count');
    return { file: value.name, features };
  } catch {
    throw new BidUploadError('invalidCatalog', 422);
  }
}

const enumeration =
  /^\s*(?:[•●▪*-]+\s*|(?:\d+(?:\.\d+)*|[一二三四五六七八九十]+)[、.．)）]\s*)/u;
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
  return tender.pages.flatMap((page, pageIndex) =>
    page.split(/\r\n|\r|\n/).flatMap((line, index) => {
      const stripped = line.trim().replace(enumeration, '');
      if (heading.test(stripped) || procurement.test(stripped)) return [];
      return (line.match(statement) ?? []).flatMap((part): TenderSource[] => {
        const excerpt = part.trim();
        const content = excerpt.replace(enumeration, '').trim();
        if (!requirement.test(content) && !names.has(normalize(content)))
          return [];
        return [
          {
            file: tender.file,
            page: tender.isPdf ? pageIndex + 1 : null,
            line: index + 1,
            excerpt,
          },
        ];
      });
    })
  );
}

export function compareTender(
  tender: Awaited<ReturnType<typeof readTender>>,
  catalog: Awaited<ReturnType<typeof readCatalog>>
): ComparisonReport {
  const features = catalog.features.map((feature) => {
    const name = normalize(feature.name.trim());
    const description = feature.description.trim();
    return {
      feature,
      name,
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
    new Set(features.map(({ name }) => name))
  );
  if (!requirements.length) throw new BidUploadError('emptyRequirements', 422);
  if (requirements.length > 150) throw new BidUploadError('limit', 422);

  return {
    catalogFile: catalog.file,
    requirements: requirements.map((source): ComparisonItem => {
      const claim = normalize(source.excerpt);
      const direct = features.filter(
        ({ name, normalized, clauses }) =>
          normalized === claim ||
          clauses.includes(claim) ||
          (name.length >= 2 && claim.includes(name))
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
      const explicitlyUnsupported = candidate.description
        .split(/[。；;\n]+/u)
        .some((part) => {
          const statement = part.trim();
          return (
            negative.test(statement) &&
            normalize(statement.replace(negative, '')) === claim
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
        (candidate.normalized === claim || candidate.clauses.includes(claim))
      ) {
        return { source, candidates, status: 'match', reason: 'sameText' };
      }
      return { source, candidates, status: 'gap', reason: 'scopeDiff' };
    }),
  };
}
