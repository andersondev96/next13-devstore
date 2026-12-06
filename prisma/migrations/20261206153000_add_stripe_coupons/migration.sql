CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "stripeCouponId" TEXT NOT NULL,
    "name" TEXT,
    "amountOff" INTEGER,
    "percentOff" DOUBLE PRECISION,
    "currency" TEXT,
    "duration" TEXT NOT NULL,
    "durationInMonths" INTEGER,
    "redeemBy" TIMESTAMP(3),
    "valid" BOOLEAN NOT NULL,
    "maxRedemptions" INTEGER,
    "timesRedeemed" INTEGER NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CouponPromotionCode" (
    "id" TEXT NOT NULL,
    "stripePromotionCodeId" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "maxRedemptions" INTEGER,
    "timesRedeemed" INTEGER NOT NULL,
    "firstTimeTransaction" BOOLEAN NOT NULL,
    "minimumAmount" INTEGER,
    "minimumAmountCurrency" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CouponPromotionCode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Coupon_stripeCouponId_key" ON "Coupon"("stripeCouponId");
CREATE UNIQUE INDEX "CouponPromotionCode_stripePromotionCodeId_key" ON "CouponPromotionCode"("stripePromotionCodeId");
CREATE UNIQUE INDEX "CouponPromotionCode_code_key" ON "CouponPromotionCode"("code");
CREATE INDEX "CouponPromotionCode_couponId_idx" ON "CouponPromotionCode"("couponId");

ALTER TABLE "CouponPromotionCode"
ADD CONSTRAINT "CouponPromotionCode_couponId_fkey"
FOREIGN KEY ("couponId") REFERENCES "Coupon"("stripeCouponId")
ON DELETE CASCADE ON UPDATE CASCADE;
