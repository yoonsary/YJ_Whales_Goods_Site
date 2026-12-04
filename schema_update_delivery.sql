-- 통판(택배 배송) 지원을 위한 orders 테이블 컬럼 추가 SQL
-- Supabase 대시보드 -> SQL Editor 에서 아래 쿼리를 실행해 주세요.

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS order_type TEXT DEFAULT 'pickup',
ADD COLUMN IF NOT EXISTS recipient_name TEXT,
ADD COLUMN IF NOT EXISTS recipient_phone TEXT,
ADD COLUMN IF NOT EXISTS postal_code TEXT,
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS address_detail TEXT,
ADD COLUMN IF NOT EXISTS delivery_memo TEXT,
ADD COLUMN IF NOT EXISTS delivery_fee INTEGER NOT NULL DEFAULT 0;

-- 컬럼 설명 (주석)
COMMENT ON COLUMN orders.order_type IS '주문 방식: pickup(현장수령) 또는 delivery(통판)';
COMMENT ON COLUMN orders.recipient_name IS '수령인 성함 (통판 시 받는 사람)';
COMMENT ON COLUMN orders.recipient_phone IS '수령인 연락처 (통판 시 받는 사람)';
COMMENT ON COLUMN orders.postal_code IS '배송지 우편번호';
COMMENT ON COLUMN orders.address IS '배송지 기본 주소';
COMMENT ON COLUMN orders.address_detail IS '배송지 상세 주소';
COMMENT ON COLUMN orders.delivery_memo IS '배송 요청사항 메모';

COMMENT ON COLUMN orders.delivery_fee IS '배송비 (통판 5만원 미만 3500원, 5만원 이상 무료)';
