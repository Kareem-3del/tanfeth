-- Dev helper: shape a Tanfeeth database's approved contracts as feed v1 payloads
-- (one JSON per line), so the platform can be exercised before the feed module ships.
-- Read-only. Same gate as the real feed: approved statuses only.
WITH cat AS (SELECT id, name, unit, classification_code FROM catalog_items),
c AS (SELECT * FROM contracts WHERE status IN ('ongoing','suspended','completed','closed','expired'))
SELECT json_build_object(
  'feedVersion', 1,
  'sentAt', now(),
  'source', json_build_object('entityName', (SELECT name FROM entity_profile LIMIT 1), 'city', (SELECT profile->>'city' FROM entity_profile LIMIT 1)),
  'contract', json_build_object(
    'externalId', c.id, 'number', c.contract_number, 'title', c.name, 'status', c.status,
    'contractDate', coalesce(c.sign_date, c.start_date, c.created_at::date), 'startDate', c.start_date, 'endDate', c.end_date,
    'value', coalesce(c.revised_value, c.value), 'department', c.supervising_department, 'city', NULL, 'activity', c.category,
    'competitionExternalId', c.competition_id,
    'contractor', json_build_object('name', c.contractor_name, 'unifiedNumber', NULL, 'crNumber', NULL),
    'updatedAt', c.updated_at),
  'lines', coalesce((SELECT json_agg(json_build_object(
      'externalId', li.id, 'itemNumber', li.item_number, 'description', li.description, 'unit', li.unit,
      'quantity', li.quantity, 'unitPrice', li.unit_price,
      'catalogItem', (SELECT json_build_object('externalId', ci.id, 'name', ci.name, 'unit', ci.unit, 'classificationCode', ci.classification_code, 'category', NULL)
                        FROM catalog_prices cp JOIN cat ci ON ci.id = cp.item_id WHERE cp.contract_line_item_id = li.id LIMIT 1)))
     FROM contract_line_items li WHERE li.contract_id = c.id), '[]'::json),
  'offers', coalesce((SELECT json_agg(json_build_object(
      'externalId', o.id, 'bidder', json_build_object('name', o.contractor_name, 'unifiedNumber', o.contractor_unified_number, 'crNumber', o.contractor_cr),
      'awarded', o.id = (SELECT awarded_offer_id FROM competitions WHERE id = c.competition_id), 'totalValue', o.financial_amount, 'submittedAt', o.created_at,
      'lines', coalesce((SELECT json_agg(json_build_object('description', ci.name, 'unit', coalesce(cp.unit, ci.unit), 'quantity', cp.quantity, 'unitPrice', cp.unit_price,
                 'catalogItem', json_build_object('externalId', ci.id, 'name', ci.name, 'unit', ci.unit, 'classificationCode', ci.classification_code, 'category', NULL)))
                 FROM catalog_prices cp JOIN cat ci ON ci.id = cp.item_id WHERE cp.source = 'offer' AND cp.offer_id = o.id), '[]'::json)))
     FROM offers o WHERE c.competition_id IS NOT NULL AND o.competition_id = c.competition_id), '[]'::json),
  'estimate', json_build_object(
    'totalValue', (SELECT estimated_value FROM competitions WHERE id = c.competition_id), 'date', NULL,
    'lines', coalesce((SELECT json_agg(json_build_object('description', ci.name, 'unit', coalesce(cp.unit, ci.unit), 'quantity', cp.quantity, 'unitPrice', cp.unit_price,
                 'catalogItem', json_build_object('externalId', ci.id, 'name', ci.name, 'unit', ci.unit, 'classificationCode', ci.classification_code, 'category', NULL)))
                 FROM catalog_prices cp JOIN cat ci ON ci.id = cp.item_id WHERE cp.source = 'boq' AND c.competition_id IS NOT NULL AND cp.competition_id = c.competition_id), '[]'::json))
)
FROM c;
