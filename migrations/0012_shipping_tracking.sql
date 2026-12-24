-- Courier name + public tracking link alongside the existing tracking_number
-- (AWB). All nullable so pre-shipment orders stay valid.
ALTER TABLE orders ADD COLUMN tracking_courier TEXT;
ALTER TABLE orders ADD COLUMN tracking_url     TEXT;
