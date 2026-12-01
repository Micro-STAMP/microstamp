UPDATE recommendations
SET description = REPLACE(description, 'orders for the SICU team', 'orders for the CICU team')
WHERE id = 'a7e01204-c948-4925-8538-777d6ac37f68';
