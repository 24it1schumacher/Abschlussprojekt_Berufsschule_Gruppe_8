-- Fiktive, datenschutzfreie Demodaten. Kann nach den Schema-Schritten 003-005
-- wiederholt ausgeführt werden, ohne bestehende Datensätze zu verändern.
SET ROLE maschinenverleih_app;

BEGIN;

INSERT INTO machine_type (name, description, daily_rental_rate, currency_code)
VALUES
    ('DEMO Baggerzilla Kompaktbagger', 'Fiktiver Demobagger für lokale Tests.', 145.00, 'EUR'),
    ('DEMO Rüttel-Rudi Vibrationsplatte', 'Fiktive Rüttelplatte für lokale Tests.', 42.00, 'EUR'),
    ('DEMO Kranich Mobilkran', 'Fiktiver Mobilkran für lokale Tests.', 310.00, 'EUR'),
    ('DEMO Walzen-Willi Straßenwalze', 'Fiktive Straßenwalze für lokale Tests.', 185.00, 'EUR'),
    ('DEMO Beton-Berti Mischmaschine', 'Fiktiver Betonmischer für lokale Tests.', 28.00, 'EUR')
ON CONFLICT (name) DO NOTHING;

INSERT INTO rental_location (
    location_code, name, street, postal_code, city, country_code
)
VALUES (
    'DEMO-DEPOT', 'Demolager', 'Musterstraße 1', '12345', 'Musterstadt', 'DE'
)
ON CONFLICT (location_code) DO NOTHING;

INSERT INTO machine (
    machine_type_id,
    rental_location_id,
    serial_number,
    manufacture_year,
    operating_hours,
    condition_code
)
SELECT
    mt.machine_type_id,
    location.rental_location_id,
    demo.serial_number,
    demo.manufacture_year,
    demo.operating_hours,
    'GOOD'
FROM (
    VALUES
        ('DEMO Baggerzilla Kompaktbagger', 'DEMO-BAGGERZILLA-001', 2022, 384.5::NUMERIC),
        ('DEMO Rüttel-Rudi Vibrationsplatte', 'DEMO-RUETTEL-RUDI-001', 2023, 92.0::NUMERIC),
        ('DEMO Kranich Mobilkran', 'DEMO-KRANICH-001', 2021, 716.0::NUMERIC),
        ('DEMO Walzen-Willi Straßenwalze', 'DEMO-WALZEN-WILLI-001', 2020, 1240.5::NUMERIC),
        ('DEMO Beton-Berti Mischmaschine', 'DEMO-BETON-BERTI-001', 2024, 18.0::NUMERIC)
) AS demo(type_name, serial_number, manufacture_year, operating_hours)
JOIN machine_type mt ON mt.name = demo.type_name
CROSS JOIN rental_location location
WHERE location.location_code = 'DEMO-DEPOT'
ON CONFLICT (serial_number) DO NOTHING;

INSERT INTO maintenance_plan (
    machine_id, service_interval_hours, service_interval_months, notes
)
SELECT
    machine.machine_id,
    demo.service_interval_hours,
    demo.service_interval_months,
    'Fiktiver Wartungsplan für lokale Tests.'
FROM (
    VALUES
        ('DEMO-BAGGERZILLA-001', 500::NUMERIC, 12),
        ('DEMO-RUETTEL-RUDI-001', 250::NUMERIC, 12),
        ('DEMO-KRANICH-001', 750::NUMERIC, 12),
        ('DEMO-WALZEN-WILLI-001', 500::NUMERIC, 12),
        ('DEMO-BETON-BERTI-001', 200::NUMERIC, 12)
) AS demo(serial_number, service_interval_hours, service_interval_months)
JOIN machine ON machine.serial_number = demo.serial_number
ON CONFLICT (machine_id) DO NOTHING;

COMMIT;
