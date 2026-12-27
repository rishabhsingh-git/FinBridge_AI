# FinBridge Deployment Guide

Complete production deployment guide for FinBridge — AI-powered multi-tenant accounting SaaS.

---

## Table of Contents

1. [Quick Start (Local)](#quick-start-local)
2. [Docker Deployment](#docker-deployment)
3. [AWS Deployment](#aws-deployment)
4. [Environment Configuration](#environment-configuration)
5. [Database & Seeding](#database--seeding)
6. [Troubleshooting](#troubleshooting)

---

## Quick Start (Local)
docker compose --profile full build --no-cache api
docker compose --profile full up -d --force-recreate api
### Prerequisites

- Node.js 22+ (`node --version`)
- pnpm 10+ (`pnpm --version`)
- PostgreSQL 16+ (local or Docker)
- Docker & Docker Compose (for containerized setup)
- Git

### Step 1: Clone & Install

```bash
git clone <repo-url> finbridge
cd finbridge
pnpm install
```

### Step 2: Environment Setup

```bash
# Copy example env to local
cp .env.example .env

# Key variables to update in .env:
# POSTGRES_HOST=localhost (or your DB host)
# POSTGRES_PASSWORD=<strong-password>
# JWT_ACCESS_SECRET=<32+ random chars>
# JWT_REFRESH_SECRET=<32+ random chars>
# OPENAI_API_KEY=sk-... (optional for AI service)
# S3_ACCESS_KEY & S3_SECRET_KEY (MinIO/S3 credentials)
```

### Step 3: Start Infrastructure (PostgreSQL + MinIO)

```bash
# Option A: Docker Compose (recommended for local dev)
docker compose up postgres minio minio-init -d

# Wait ~10 seconds for services to be ready
sleep 10
```

### Step 4: Database Migration & Seed

```bash
# Run migrations
pnpm --filter @fin-bridge/db migration:run

# Seed demo data (creates 4 demo users + sample companies, documents)
pnpm --filter @fin-bridge/db seed
```

### Step 5: Start Development Servers

**Terminal 1 — API + Web (concurrently):**
```bash
pnpm dev
```

**Terminal 2 — AI Service (if you have OpenAI key):**
```bash
pnpm dev:ai
```

### Step 6: Access the App

- **Frontend:** http://localhost:3000
- **API:** http://localhost:4000
- **AI Service:** http://localhost:8001
- **MinIO Console:** http://localhost:9001 (admin/finbridge_dev_secret)

### Demo Credentials

Login at http://localhost:3000 with:

| Role | Email | Password |
|------|-------|----------|
| Platform Admin | admin@finbridge.io | password123 |
| Firm Admin | firm@stellar.co | password123 |
| Accountant | accountant@stellar.co | password123 |
| Company Admin | admin@lumenlabs.io | password123 |

---

## Docker Deployment

### Build Images

```bash
# Build all services
docker compose build

# Or specific services
docker compose build api web ai
```

### Run Full Stack (Local)

```bash
# Start everything including DB
docker compose up -d

# Wait for health checks (~15 seconds)
docker compose ps

# Tail logs
docker compose logs -f
```

### Run Full Stack (With Profile)

For production-like setup with all services:

```bash
docker compose --profile full up -d
```

This starts:
- PostgreSQL (port 5432)
- MinIO (ports 9000, 9001)
- API (port 4000)
- AI Service (port 8001)
- Web (port 3000)

### Health Check

```bash
curl http://localhost:4000/health
curl http://localhost:8001/health
curl http://localhost:3000  # Next.js server
```

---

## AWS Deployment

### Architecture

```
Route53 (DNS)
    ↓
CloudFront (CDN, optional)
    ↓
Application Load Balancer (ALB)
    ├─→ EC2 Instance (API + Web + AI)
    └─→ RDS (PostgreSQL)
       S3 (Document Storage)
```

### Prerequisites

- AWS Account with free tier eligibility
- AWS CLI v2 configured (`aws configure`)
- Docker installed locally

### Step 1: Create RDS PostgreSQL (Managed)

```bash
# Using AWS CLI
aws rds create-db-instance \
  --db-instance-identifier finbridge-db \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --master-username finbridge \
  --master-user-password '<strong-password>' \
  --allocated-storage 20 \
  --backup-retention-period 7 \
  --multi-az false \
  --publicly-accessible true \
  --storage-type gp2 \
  --region us-east-1
```

Or use AWS Console → RDS → Create Database → PostgreSQL 16.

**Get DB endpoint:**
```bash
aws rds describe-db-instances \
  --db-instance-identifier finbridge-db \
  --region us-east-1 \
  --query 'DBInstances[0].Endpoint.Address'
```

### Step 2: Create S3 Bucket

```bash
aws s3api create-bucket \
  --bucket finbridge-documents-prod \
  --region us-east-1

# Block public access
aws s3api put-public-access-block \
  --bucket finbridge-documents-prod \
  --public-access-block-configuration \
  "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

# Enable versioning for audit
aws s3api put-bucket-versioning \
  --bucket finbridge-documents-prod \
  --versioning-configuration Status=Enabled
```

### Step 3: Create EC2 Instance

```bash
# Launch t3.medium (free tier: t3.micro works for demo, upgrade to t3.small for production)
aws ec2 run-instances \
  --image-id ami-0c55b159cbfafe1f0 \
  --instance-type t3.micro \
  --key-name <your-key-pair> \
  --security-group-ids <sg-id> \
  --region us-east-1

# Get instance ID
INSTANCE_ID=$(aws ec2 describe-instances --filters "Name=instance-state-name,Values=running" --query 'Reservations[0].Instances[0].InstanceId' --region us-east-1)

# Get public IP
PUBLIC_IP=$(aws ec2 describe-instances --instance-ids $INSTANCE_ID --query 'Reservations[0].Instances[0].PublicIpAddress' --region us-east-1)
```

### Step 4: Configure EC2 Security Group

```bash
# Get security group
SG_ID=$(aws ec2 describe-instances --instance-ids $INSTANCE_ID --query 'Reservations[0].Instances[0].SecurityGroups[0].GroupId' --region us-east-1)

# Allow inbound traffic
aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 22 \
  --cidr 0.0.0.0/0  # Restrict this in production!

aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 80 \
  --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 443 \
  --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 3000 \
  --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 4000 \
  --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
  --group-id $SG_ID \
  --protocol tcp \
  --port 8001 \
  --cidr 0.0.0.0/0
```

### Step 5: SSH into EC2 & Install Docker

```bash
ssh -i /path/to/key.pem ec2-user@$PUBLIC_IP

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add user to docker group
sudo usermod -aG docker ec2-user
newgrp docker

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verify
docker --version
docker-compose --version
```

### Step 6: Deploy FinBridge on EC2

```bash
# Clone repo
cd /opt
sudo git clone <repo-url> finbridge
cd finbridge
sudo chown -R $USER:$USER .

# Create production .env
cat > .env <<EOF
NODE_ENV=production
POSTGRES_HOST=<rds-endpoint>
POSTGRES_PORT=5432
POSTGRES_USER=finbridge
POSTGRES_PASSWORD=<rds-password>
POSTGRES_DB=finbridge
DATABASE_URL=postgresql://finbridge:<password>@<rds-endpoint>:5432/finbridge

API_PORT=4000
API_HOST=0.0.0.0
API_BASE_URL=https://<your-domain>
API_CORS_ORIGIN=https://<your-domain>

JWT_ACCESS_SECRET=$(openssl rand -hex 32)
JWT_REFRESH_SECRET=$(openssl rand -hex 32)
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d

AI_PORT=8001
AI_HOST=0.0.0.0
AI_BASE_URL=https://<your-domain>/ai
AI_INTERNAL_TOKEN=$(openssl rand -hex 16)

OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o
OPENAI_VISION_MODEL=gpt-4o

WEB_PORT=3000
NEXT_PUBLIC_API_BASE_URL=https://<your-domain>
NEXT_PUBLIC_APP_NAME=FinBridge

S3_ENDPOINT=https://s3.us-east-1.amazonaws.com
S3_PUBLIC_ENDPOINT=https://finbridge-documents-prod.s3.us-east-1.amazonaws.com
S3_REGION=us-east-1
S3_ACCESS_KEY=<aws-access-key>
S3_SECRET_KEY=<aws-secret-key>
S3_BUCKET=finbridge-documents-prod
S3_FORCE_PATH_STYLE=false

LOG_LEVEL=info

# Razorpay (optional)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_PLAN_STARTER_MONTHLY=
RAZORPAY_PLAN_STARTER_YEARLY=
# ... other Razorpay plan IDs
EOF

# Build & run with docker-compose
docker-compose --profile full build
docker-compose --profile full up -d

# Wait for services
sleep 30

# Run migrations
docker-compose exec api pnpm --filter @fin-bridge/db migration:run
docker-compose exec api pnpm --filter @fin-bridge/db seed

# Check status
docker-compose ps
docker-compose logs -f
```

### Step 7: Setup Nginx Reverse Proxy (Optional but Recommended)

```bash
# Install Nginx
sudo yum install nginx -y

# Create Nginx config
sudo tee /etc/nginx/conf.d/finbridge.conf > /dev/null <<EOF
upstream api {
  server localhost:4000;
}

upstream web {
  server localhost:3000;
}

upstream ai {
  server localhost:8001;
}

server {
  listen 80;
  server_name _;

  client_max_body_size 100M;

  location /api {
    proxy_pass http://api;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location /ai {
    proxy_pass http://ai;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }

  location / {
    proxy_pass http://web;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
EOF

# Start Nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Step 8: Get a Domain & SSL Certificate (via Let's Encrypt)

```bash
# Install Certbot
sudo yum install certbot python3-certbot-nginx -y

# Get certificate (replace domain.com)
sudo certbot certonly --standalone -d domain.com

# Update Nginx config to use SSL
sudo tee /etc/nginx/conf.d/finbridge.conf > /dev/null <<EOF
...
server {
  listen 443 ssl http2;
  server_name domain.com;
  
  ssl_certificate /etc/letsencrypt/live/domain.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/domain.com/privkey.pem;
  
  ...
}

# Redirect HTTP to HTTPS
server {
  listen 80;
  server_name domain.com;
  return 301 https://\$server_name\$request_uri;
}
EOF

sudo systemctl reload nginx
```

---

## Environment Configuration

### Core Variables

```bash
# Database
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=finbridge
POSTGRES_PASSWORD=<strong-password>
POSTGRES_DB=finbridge
DATABASE_URL=postgresql://...

# API
API_PORT=4000
API_HOST=0.0.0.0
API_BASE_URL=http://localhost:4000
API_CORS_ORIGIN=http://localhost:3000

# JWT
JWT_ACCESS_SECRET=<32+ random chars>
JWT_REFRESH_SECRET=<32+ random chars>
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d

# AI Service
AI_PORT=8001
AI_HOST=0.0.0.0
AI_BASE_URL=http://localhost:8001
AI_INTERNAL_TOKEN=<random-token>

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o
OPENAI_VISION_MODEL=gpt-4o

# Storage (S3 or MinIO)
S3_ENDPOINT=http://localhost:9000  # MinIO locally
S3_PUBLIC_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_ACCESS_KEY=finbridge
S3_SECRET_KEY=finbridge_dev_secret
S3_BUCKET=finbridge-documents
S3_FORCE_PATH_STYLE=true  # MinIO requires this

# Razorpay (optional)
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
# Plan IDs
RAZORPAY_PLAN_STARTER_MONTHLY=...
```

Generate strong secrets:
```bash
openssl rand -hex 32  # For JWT secrets
openssl rand -hex 16  # For internal tokens
```

---

## Database & Seeding

### Migrations

```bash
# Run pending migrations
pnpm --filter @fin-bridge/db migration:run

# Revert last migration
pnpm --filter @fin-bridge/db migration:revert

# Generate migration from schema changes
pnpm --filter @fin-bridge/db migration:generate

# See migration history
pnpm --filter @fin-bridge/db migration:show
```

### Seeding

```bash
# Seed demo data (run once)
pnpm --filter @fin-bridge/db seed

# This creates:
# - 4 demo users (platform admin, firm admin, accountant, company admin)
# - 2 sample firms
# - 4 sample companies
# - Sample payment heads
# - Realistic transaction data
```

### Reset Database (Warning: Destructive)

```bash
# Drop all tables and re-seed (local dev only!)
pnpm --filter @fin-bridge/db migration:revert-all
pnpm --filter @fin-bridge/db migration:run
pnpm --filter @fin-bridge/db seed
```

---

## Troubleshooting

### "Connection refused" to Postgres

```bash
# Check if Postgres is running
docker-compose ps postgres

# Restart Postgres
docker-compose restart postgres

# Or start from scratch
docker-compose down
docker volume rm finbridge_postgres_data
docker-compose up postgres -d
```

### "EACCES: permission denied" S3 operations

- Check AWS credentials are correct
- Ensure IAM user has S3 permissions: `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`
- Verify bucket exists and is accessible

### "Failed to extract invoice" (AI service)

- Verify `OPENAI_API_KEY` is set
- Check OpenAI API is reachable (not geo-blocked)
- Ensure model name is correct (`gpt-4o` recommended)
- Check logs: `docker-compose logs ai`

### "Port already in use"

```bash
# Find process using port 4000
lsof -i :4000

# Kill process
kill -9 <PID>

# Or change port in .env
API_PORT=4001
```

### "Migration failed"

```bash
# Check migration status
pnpm --filter @fin-bridge/db migration:show

# View pending migrations
pnpm --filter @fin-bridge/db migration:pending

# Re-run migrations
pnpm --filter @fin-bridge/db migration:run
```

---

## Monitoring

### Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f api

# Last 100 lines
docker-compose logs --tail 100
```

### Health Endpoints

```bash
curl http://localhost:4000/health
curl http://localhost:8001/health
```

### Database Backups (AWS RDS)

```bash
# Manual snapshot
aws rds create-db-snapshot \
  --db-instance-identifier finbridge-db \
  --db-snapshot-identifier finbridge-backup-$(date +%s)
```

---

## Production Checklist

- [ ] Use strong passwords for DB and JWT secrets
- [ ] Enable HTTPS/SSL with valid certificate
- [ ] Configure IAM roles properly (no hardcoded keys)
- [ ] Enable RDS automated backups
- [ ] Enable S3 versioning
- [ ] Set up CloudWatch monitoring (optional)
- [ ] Configure log retention
- [ ] Test disaster recovery procedures
- [ ] Document runbooks for common issues
- [ ] Set up alerting for critical services

---

## Support

For issues, check:
- Docker logs: `docker-compose logs -f`
- Application logs: Check `LOG_LEVEL` in .env
- Database: `psql -h localhost -U finbridge -d finbridge`
- S3: AWS Console or `aws s3 ls finbridge-documents-prod --recursive`

