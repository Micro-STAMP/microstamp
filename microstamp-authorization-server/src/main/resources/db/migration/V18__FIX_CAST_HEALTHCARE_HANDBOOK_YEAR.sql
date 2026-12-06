-- Corrige o ano do CAST Handbook Healthcare na descricao da analise de exemplo do guest (2026 -> 2024).

UPDATE microstamp.analyses
SET description = REPLACE(description, 'by Nancy Leveson, 2026)', 'by Nancy Leveson, 2024)')
WHERE id = 'c8123c43-b236-4452-b62c-588d1bc140ea';
