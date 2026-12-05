$ErrorActionPreference = "Stop"
docker compose up -d database
$container = docker compose ps -q database
if (-not $container) { throw "PostgreSQL/pgvector container did not start." }
docker compose exec -T database psql -U kisanvaani -d kisanvaani -c "TRUNCATE knowledge_vectors;"
Write-Host "Knowledge metadata schema recreated. Configure a multilingual embedding provider, then run the embedding loader."
