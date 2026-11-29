// Independent evidence registers are editorial overlays. A registered
// disposition is not comprehensive external verification of the source.
import issue59 from '../../P1-ISSUE59-REVIEW.json' with {type:'json'};
import graphics from '../../P1-2026-11-05-GRAPHICS-REVIEW.json' with {type:'json'};
import ongoing from '../../P1-ONGOING-SOURCE-REVIEW.json' with {type:'json'};

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const validHttps = value => {
  if (typeof value !== 'string' || !value.startsWith('https://')) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
};

// Normalize all three schemas through the same fail-closed identity and
// evidence checks. Keeping this pure also allows synthetic negative fixtures.
export function buildSourceReviewRegistry(historical, graphicsReview, ongoingReview) {
  const records = new Map();
  const add = (row, schema) => {
    const file = row?.path;
    if (!isRecord(row) || typeof file !== 'string' || !file.endsWith('.md')
      || !/^(research|docs\/governance|showcase\/design)\//.test(file)
      || file.split('/').some(part => !part || part === '.' || part === '..') || file.includes('\\')) {
      throw new Error('Invalid source review path: '+file);
    }
    if (records.has(file)) throw new Error('Duplicate source review: '+file);
    if (!validDate(row.reviewedOn)) throw new Error('Invalid source review date: '+file);
    for (const key of ['sourceRevision','sourceBlobSha']) {
      if (typeof row[key] !== 'string' || !/^[0-9a-f]{40}$/.test(row[key])) {
        throw new Error('Source review missing exact '+key+': '+file);
      }
    }
    if (row.externallyVerifiedAllClaims !== false) {
      throw new Error('A bounded source intake must explicitly reject full independent verification: '+file);
    }

    const legacy = schema === 'historical';
    const notice = schema === 'graphics'
      ? '這是有範圍限制的圖形工程研究，僅核對特定官方功能及來源；效能尚未實測，所有外部主張並未逐項獨立驗證。'
      : row.publicNotice;
    const disposition = legacy ? row.dispositionReason : row.verifiedScope;
    const gate = legacy ? row.adoptionGate : row.remainingWork;
    const date = legacy ? row.dispositionReviewedOn : row.reviewedOn;
    const evidence = legacy ? row.evidenceUrls : row.knownSources;
    const additionalEvidence = legacy ? row.additionalEvidenceUrls : [];

    if (!validDate(date)) throw new Error('Invalid source disposition date: '+file);
    for (const [field, value] of [['publicNotice', notice], ['dispositionReason', disposition], ['adoptionGate', gate]]) {
      if (typeof value !== 'string' || value.trim().length < 25) {
        throw new Error('Source review missing '+field+': '+file);
      }
    }
    if (!Array.isArray(evidence) || !evidence.every(validHttps) || (!legacy && !evidence.length)
      || !Array.isArray(additionalEvidence) || !additionalEvidence.every(validHttps)) {
      throw new Error('Source review has invalid HTTPS evidence URLs: '+file);
    }
    if (legacy && additionalEvidence.length && (typeof row.additionalEvidenceScope !== 'string'
      || row.additionalEvidenceScope.trim().length < 16)) {
      throw new Error('Source review missing additional evidence scope: '+file);
    }

    records.set(file, Object.freeze({
      ...(legacy ? row : {
        path:file,
        sourceBlobSha:row.sourceBlobSha,
        sourceRevision:row.sourceRevision,
        dispositionReviewedOn:date,
        publicNotice:notice,
        dispositionReason:disposition,
        additionalEvidenceScope:null,
        adoptionGate:gate,
        externallyVerifiedAllClaims:false,
        benchmarkStatus:row.benchmarkStatus
      }),
      evidenceUrls:Object.freeze([...evidence]),
      additionalEvidenceUrls:Object.freeze([...additionalEvidence])
    }));
  };

  for (const [registry, expectedVersion, schema] of [
    [historical,2,'historical'],
    [graphicsReview,1,'graphics'],
    [ongoingReview,1,'ongoing']
  ]) {
    if (!isRecord(registry) || registry.schemaVersion !== expectedVersion || !Array.isArray(registry.items)) {
      throw new Error('Invalid '+schema+' source review registry');
    }
    for (const row of registry.items) add(row, schema);
  }
  return records;
}

const records = buildSourceReviewRegistry(issue59, graphics, ongoing);
export function reviewForSource(file){
  return records.get(file)||null;
}
export const REVIEW_COUNT=records.size;
