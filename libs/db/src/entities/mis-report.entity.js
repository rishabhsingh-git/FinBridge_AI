"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MISReport = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const tenant_entity_1 = require("./tenant.entity");
const company_entity_1 = require("./company.entity");
const user_entity_1 = require("./user.entity");
let MISReport = class MISReport {
    id;
    tenantId;
    tenant;
    companyId;
    company;
    accountantId;
    accountant;
    title;
    period;
    storageKey;
    status;
    summary;
    highlights;
    publishedAt;
    createdAt;
    updatedAt;
};
exports.MISReport = MISReport;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], MISReport.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "companyId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => company_entity_1.Company, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'companyId' }),
    tslib_1.__metadata("design:type", company_entity_1.Company)
], MISReport.prototype, "company", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "accountantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'SET NULL' }),
    (0, typeorm_1.JoinColumn)({ name: 'accountantId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], MISReport.prototype, "accountant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200 }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "title", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 16 }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "period", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 600, nullable: true }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "storageKey", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.MISReportStatus, default: enums_1.MISReportStatus.DRAFT }),
    tslib_1.__metadata("design:type", String)
], MISReport.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], MISReport.prototype, "summary", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], MISReport.prototype, "highlights", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz', nullable: true }),
    tslib_1.__metadata("design:type", Date)
], MISReport.prototype, "publishedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], MISReport.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], MISReport.prototype, "updatedAt", void 0);
exports.MISReport = MISReport = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'mis_reports' }),
    (0, typeorm_1.Index)(['tenantId', 'companyId', 'period'])
], MISReport);
//# sourceMappingURL=mis-report.entity.js.map