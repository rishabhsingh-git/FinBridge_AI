"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Company = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const tenant_entity_1 = require("./tenant.entity");
const user_entity_1 = require("./user.entity");
const document_entity_1 = require("./document.entity");
const transaction_entity_1 = require("./transaction.entity");
let Company = class Company {
    id;
    tenantId;
    tenant;
    name;
    legalName;
    gstin;
    pan;
    address;
    industry;
    defaultCurrency;
    status;
    metadata;
    createdAt;
    updatedAt;
    users;
    documents;
    transactions;
};
exports.Company = Company;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, (tenant) => tenant.companies, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], Company.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200 }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "name", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "legalName", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 32, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "gstin", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 32, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "pan", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "address", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 80, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "industry", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 8, default: 'INR' }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "defaultCurrency", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.CompanyStatus, default: enums_1.CompanyStatus.ACTIVE }),
    tslib_1.__metadata("design:type", String)
], Company.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: {} }),
    tslib_1.__metadata("design:type", Object)
], Company.prototype, "metadata", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Company.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Company.prototype, "updatedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => user_entity_1.User, (user) => user.company),
    tslib_1.__metadata("design:type", Array)
], Company.prototype, "users", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => document_entity_1.Document, (doc) => doc.company),
    tslib_1.__metadata("design:type", Array)
], Company.prototype, "documents", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => transaction_entity_1.Transaction, (txn) => txn.company),
    tslib_1.__metadata("design:type", Array)
], Company.prototype, "transactions", void 0);
exports.Company = Company = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'companies' }),
    (0, typeorm_1.Index)(['tenantId', 'name'])
], Company);
//# sourceMappingURL=company.entity.js.map