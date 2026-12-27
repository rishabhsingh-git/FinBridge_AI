"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tenant = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const enums_1 = require("../enums");
const company_entity_1 = require("./company.entity");
const user_entity_1 = require("./user.entity");
const payment_head_entity_1 = require("./payment-head.entity");
let Tenant = class Tenant {
    id;
    slug;
    name;
    legalName;
    primaryContactEmail;
    plan;
    status;
    branding;
    createdAt;
    updatedAt;
    companies;
    users;
    paymentHeads;
};
exports.Tenant = Tenant;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ type: 'varchar', length: 120 }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "slug", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200 }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "name", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "legalName", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 320, nullable: true }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "primaryContactEmail", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.TenantPlan, default: enums_1.TenantPlan.GROWTH }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "plan", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: enums_1.TenantStatus, default: enums_1.TenantStatus.ACTIVE }),
    tslib_1.__metadata("design:type", String)
], Tenant.prototype, "status", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', default: {} }),
    tslib_1.__metadata("design:type", Object)
], Tenant.prototype, "branding", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Tenant.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], Tenant.prototype, "updatedAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => company_entity_1.Company, (company) => company.tenant),
    tslib_1.__metadata("design:type", Array)
], Tenant.prototype, "companies", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => user_entity_1.User, (user) => user.tenant),
    tslib_1.__metadata("design:type", Array)
], Tenant.prototype, "users", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => payment_head_entity_1.PaymentHead, (head) => head.tenant),
    tslib_1.__metadata("design:type", Array)
], Tenant.prototype, "paymentHeads", void 0);
exports.Tenant = Tenant = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'tenants' })
], Tenant);
//# sourceMappingURL=tenant.entity.js.map