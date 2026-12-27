"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Transaction = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const tenant_entity_1 = require("./tenant.entity");
const company_entity_1 = require("./company.entity");
const document_entity_1 = require("./document.entity");
const payment_head_entity_1 = require("./payment-head.entity");
const user_entity_1 = require("./user.entity");
let Transaction = class Transaction {
    id;
    tenantId;
    tenant;
    companyId;
    company;
    documentId;
    document;
    vendor;
    vendorGstin;
    invoiceNumber;
    invoiceDate;
    dueDate;
    taxableAmount;
    taxAmount;
    totalAmount;
    currency;
    paymentHeadId;
    paymentHead;
    subHeadId;
    subHead;
    status;
    aiConfidence;
    aiSuggestions;
    lineItems;
    anomalies;
    notes;
    reviewerId;
    reviewer;
    reviewedAt;
    createdAt;
    updatedAt;
};
exports.Transaction = Transaction;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], Transaction.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "companyId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => company_entity_1.Company, (company) => company.transactions, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'companyId' }),
    tslib_1.__metadata("design:type", company_entity_1.Company)
], Transaction.prototype, "company", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "documentId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => document_entity_1.Document, (doc) => doc.transactions, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'documentId' }),
    tslib_1.__metadata("design:type", document_entity_1.Document)
], Transaction.prototype, "document", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "vendor", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 32, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "vendorGstin", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 80, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "invoiceNumber", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'date', nullable: true }),
    tslib_1.__metadata("design:type", Date)
], Transaction.prototype, "invoiceDate", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'date', nullable: true }),
    tslib_1.__metadata("design:type", Date)
], Transaction.prototype, "dueDate", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'numeric', precision: 14, scale: 2, default: 0 }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "taxableAmount", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'numeric', precision: 14, scale: 2, default: 0 }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "taxAmount", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'numeric', precision: 14, scale: 2, default: 0 }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "totalAmount", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 8, default: 'INR' }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "currency", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Transaction.prototype, "paymentHeadId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => payment_head_entity_1.PaymentHead, { onDelete: 'SET NULL', nullable: true }),
    (0, typeorm_1.JoinColumn)({ name: 'paymentHeadId' }),
    tslib_1.__metadata("design:type", payment_head_entity_1.PaymentHead)
], Transaction.prototype, "paymentHead", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Transaction.prototype, "subHeadId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => payment_head_entity_1.PaymentHead, { onDelete: 'SET NULL', nullable: true }),
    (0, typeorm_1.JoinColumn)({ name: 'subHeadId' }),
    tslib_1.__metadata("design:type", payment_head_entity_1.PaymentHead)
], Transaction.prototype, "subHead", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.TransactionStatus, default: enums_1.TransactionStatus.PENDING }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'float', default: 0 }),
    tslib_1.__metadata("design:type", Number)
], Transaction.prototype, "aiConfidence", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Transaction.prototype, "aiSuggestions", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: [] }),
    tslib_1.__metadata("design:type", Array)
], Transaction.prototype, "lineItems", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: [] }),
    tslib_1.__metadata("design:type", Array)
], Transaction.prototype, "anomalies", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    tslib_1.__metadata("design:type", String)
], Transaction.prototype, "notes", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], Transaction.prototype, "reviewerId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'SET NULL', nullable: true }),
    (0, typeorm_1.JoinColumn)({ name: 'reviewerId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], Transaction.prototype, "reviewer", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Date)
], Transaction.prototype, "reviewedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Transaction.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Transaction.prototype, "updatedAt", void 0);
exports.Transaction = Transaction = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'transactions' }),
    (0, typeorm_1.Index)(['tenantId', 'companyId', 'status']),
    (0, typeorm_1.Index)(['companyId', 'invoiceDate']),
    (0, typeorm_1.Index)(['documentId'])
], Transaction);
//# sourceMappingURL=transaction.entity.js.map