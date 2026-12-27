"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Document = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const tenant_entity_1 = require("./tenant.entity");
const company_entity_1 = require("./company.entity");
const user_entity_1 = require("./user.entity");
const transaction_entity_1 = require("./transaction.entity");
let Document = class Document {
    id;
    tenantId;
    tenant;
    companyId;
    company;
    uploaderId;
    uploader;
    type;
    originalName;
    mimeType;
    sizeBytes;
    storageKey;
    storageBucket;
    status;
    confidenceScore;
    extractedData;
    aiMeta;
    anomalies;
    reviewerNotes;
    reviewerId;
    reviewer;
    reviewedAt;
    createdAt;
    updatedAt;
    transactions;
};
exports.Document = Document;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], Document.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "companyId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => company_entity_1.Company, (company) => company.documents, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'companyId' }),
    tslib_1.__metadata("design:type", company_entity_1.Company)
], Document.prototype, "company", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "uploaderId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'uploaderId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], Document.prototype, "uploader", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.DocumentType, default: enums_1.DocumentType.INVOICE }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "type", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 300 }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "originalName", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120 }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "mimeType", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'bigint' }),
    tslib_1.__metadata("design:type", Number)
], Document.prototype, "sizeBytes", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 600 }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "storageKey", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "storageBucket", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.DocumentStatus, default: enums_1.DocumentStatus.UPLOADED }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'float', default: 0 }),
    tslib_1.__metadata("design:type", Number)
], Document.prototype, "confidenceScore", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Document.prototype, "extractedData", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Document.prototype, "aiMeta", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: [] }),
    tslib_1.__metadata("design:type", Array)
], Document.prototype, "anomalies", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    tslib_1.__metadata("design:type", String)
], Document.prototype, "reviewerNotes", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Document.prototype, "reviewerId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'SET NULL', nullable: true }),
    (0, typeorm_1.JoinColumn)({ name: 'reviewerId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], Document.prototype, "reviewer", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Date)
], Document.prototype, "reviewedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Document.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Document.prototype, "updatedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => transaction_entity_1.Transaction, (txn) => txn.document),
    tslib_1.__metadata("design:type", Array)
], Document.prototype, "transactions", void 0);
exports.Document = Document = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'documents' }),
    (0, typeorm_1.Index)(['tenantId', 'companyId', 'status']),
    (0, typeorm_1.Index)(['companyId', 'createdAt'])
], Document);
//# sourceMappingURL=document.entity.js.map