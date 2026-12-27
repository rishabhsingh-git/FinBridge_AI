"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentHead = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const tenant_entity_1 = require("./tenant.entity");
let PaymentHead = class PaymentHead {
    id;
    tenantId;
    tenant;
    name;
    code;
    description;
    parentId;
    parent;
    children;
    isActive;
    createdAt;
    updatedAt;
};
exports.PaymentHead = PaymentHead;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], PaymentHead.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], PaymentHead.prototype, "tenantId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => tenant_entity_1.Tenant, (tenant) => tenant.paymentHeads, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'tenantId' }),
    tslib_1.__metadata("design:type", tenant_entity_1.Tenant)
], PaymentHead.prototype, "tenant", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120 }),
    tslib_1.__metadata("design:type", String)
], PaymentHead.prototype, "name", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 60 }),
    tslib_1.__metadata("design:type", String)
], PaymentHead.prototype, "code", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    tslib_1.__metadata("design:type", String)
], PaymentHead.prototype, "description", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid', nullable: true }),
    tslib_1.__metadata("design:type", Object)
], PaymentHead.prototype, "parentId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => PaymentHead, (head) => head.children, { onDelete: 'CASCADE', nullable: true }),
    (0, typeorm_1.JoinColumn)({ name: 'parentId' }),
    tslib_1.__metadata("design:type", PaymentHead)
], PaymentHead.prototype, "parent", void 0);
tslib_1.__decorate([
    (0, typeorm_1.OneToMany)(() => PaymentHead, (head) => head.parent),
    tslib_1.__metadata("design:type", Array)
], PaymentHead.prototype, "children", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: true }),
    tslib_1.__metadata("design:type", Boolean)
], PaymentHead.prototype, "isActive", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], PaymentHead.prototype, "createdAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.UpdateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], PaymentHead.prototype, "updatedAt", void 0);
exports.PaymentHead = PaymentHead = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'payment_heads' }),
    (0, typeorm_1.Index)(['tenantId', 'code'], { unique: true })
], PaymentHead);
//# sourceMappingURL=payment-head.entity.js.map