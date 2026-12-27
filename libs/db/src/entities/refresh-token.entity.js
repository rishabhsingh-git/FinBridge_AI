"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RefreshToken = void 0;
const tslib_1 = require("tslib");
const typeorm_1 = require("typeorm");
const user_entity_1 = require("./user.entity");
let RefreshToken = class RefreshToken {
    id;
    userId;
    user;
    tokenHash;
    revoked;
    expiresAt;
    ipAddress;
    userAgent;
    createdAt;
};
exports.RefreshToken = RefreshToken;
tslib_1.__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    tslib_1.__metadata("design:type", String)
], RefreshToken.prototype, "id", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'uuid' }),
    tslib_1.__metadata("design:type", String)
], RefreshToken.prototype, "userId", void 0);
tslib_1.__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, (user) => user.refreshTokens, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'userId' }),
    tslib_1.__metadata("design:type", user_entity_1.User)
], RefreshToken.prototype, "user", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Index)({ unique: true }),
    (0, typeorm_1.Column)({ type: 'varchar', length: 255 }),
    tslib_1.__metadata("design:type", String)
], RefreshToken.prototype, "tokenHash", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: false }),
    tslib_1.__metadata("design:type", Boolean)
], RefreshToken.prototype, "revoked", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], RefreshToken.prototype, "expiresAt", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 80, nullable: true }),
    tslib_1.__metadata("design:type", String)
], RefreshToken.prototype, "ipAddress", void 0);
tslib_1.__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 300, nullable: true }),
    tslib_1.__metadata("design:type", String)
], RefreshToken.prototype, "userAgent", void 0);
tslib_1.__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    tslib_1.__metadata("design:type", Date)
], RefreshToken.prototype, "createdAt", void 0);
exports.RefreshToken = RefreshToken = tslib_1.__decorate([
    (0, typeorm_1.Entity)({ name: 'refresh_tokens' }),
    (0, typeorm_1.Index)(['userId'])
], RefreshToken);
//# sourceMappingURL=refresh-token.entity.js.map