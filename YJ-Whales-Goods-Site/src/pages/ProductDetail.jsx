import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

function ProductDetail({ product, addToCart, setPage, showAlert }) {
  const [quantity, setQuantity] = useState(1);
  const [events, setEvents] = useState([]);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    fetchEvents();
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchEvents = async () => {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('is_active', true)
        .order('date', { ascending: true });
      if (!error && data) setEvents(data);
    } catch (err) {
      console.error("Error fetching events:", err);
    }
  };

  const isMobile = windowWidth <= 768;

  const maxQuantity = Math.min(3, product.inventory ?? 3);
  const increaseQuantity = () => setQuantity(prev => Math.min(prev + 1, maxQuantity));
  const decreaseQuantity = () => setQuantity(prev => (prev > 1 ? prev - 1 : 1));

  const totalPrice = product.price * quantity;

  const handleAddToCart = () => {
    if (isSoldOut) {
      showAlert?.('품절된 상품은 주문할 수 없습니다.');
      return;
    }
    addToCart(product, quantity);
  };

  const handleBuyNow = () => {
    if (isSoldOut) {
      showAlert?.('품절된 상품은 주문할 수 없습니다.');
      return;
    }
    addToCart(product, quantity);
    setPage('checkout');
  };

  const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);

  return (
    <div style={{...containerStyle, margin: isMobile ? '20px auto' : '60px auto'}}>
      <div style={{...contentWrapperStyle, gridTemplateColumns: isMobile ? '1fr' : '1.2fr 1fr', gap: isMobile ? '30px' : '60px'}}>
        {/* 좌측: 상품 이미지 */}
        <div style={imageSectionStyle}>
          <img src={product.img} alt={product.name} style={productImageStyle} />
        </div>

        {/* 우측: 상품 정보 및 옵션 */}
        <div style={{...infoSectionStyle, padding: isMobile ? '0' : '20px 0'}}>
          <div style={{...headerStyle, marginBottom: isMobile ? '20px' : '30px'}}>
            <span style={{...categoryStyle, fontSize: isMobile ? '12px' : '14px'}}>{product.category}</span>
            <h2 style={{...titleStyle, fontSize: isMobile ? '24px' : '36px', margin: isMobile ? '10px 0' : '15px 0'}}>{product.name}</h2>
            <p style={{...priceStyle, fontSize: isMobile ? '22px' : '28px'}}>{product.price.toLocaleString()}원</p>
            {product.inventory !== undefined && (
              <p style={{ fontSize: '13px', color: product.inventory <= 5 ? '#EF4444' : '#64748B', marginTop: '5px', fontWeight: 'bold' }}>
                {product.inventory > 0 ? `재고: ${product.inventory}개 남음` : '재고 없음'}
              </p>
            )}
          </div>

          <div style={{...dividerStyle, margin: isMobile ? '20px 0' : '30px 0'}} />

          <div style={{...descriptionSectionStyle, marginBottom: isMobile ? '20px' : '30px'}}>
            <p style={{...descriptionStyle, fontSize: isMobile ? '14px' : '16px'}}>{product.description}</p>
          </div>

          <div style={{...dividerStyle, margin: isMobile ? '20px 0' : '30px 0'}} />

          {/* 행사 안내 추가 */}
          {events.length > 0 && (
            <div style={{ marginBottom: '30px' }}>
              <h4 style={{ ...optionTitleStyle, color: '#007BFF' }}>📍 현장 수령 가능 행사</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {events.map(event => (
                  <div key={event.id} style={{ fontSize: '14px', background: '#F0F9FF', padding: '10px 15px', borderRadius: '10px', border: '1px solid #CFE2FF' }}>
                    <strong>{event.name}</strong> - {event.date}
                    {event.location && <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>{event.location}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 수량 선택기 */}
          <div style={{...optionSectionStyle, marginBottom: isMobile ? '20px' : '30px'}}>
            <h4 style={optionTitleStyle}>수량 선택</h4>
            <div style={quantitySelectorStyle}>
              <button style={quantityBtnStyle} onClick={decreaseQuantity}>-</button>
              <span style={quantityValueStyle}>{quantity}</span>
              <button style={quantityBtnStyle} onClick={increaseQuantity} disabled={quantity >= maxQuantity}>+</button>
            </div>
          </div>

          <div style={{...dividerStyle, margin: isMobile ? '20px 0' : '30px 0'}} />

          {/* 총 금액 */}
          <div style={{...totalPriceSectionStyle, marginBottom: isMobile ? '30px' : '40px'}}>
            <span style={{...totalLabelStyle, fontSize: isMobile ? '16px' : '18px'}}>총 상품 금액</span>
            <span style={{...totalValueStyle, fontSize: isMobile ? '24px' : '32px'}}>{totalPrice.toLocaleString()}원</span>
          </div>

          {/* 액션 버튼 */}
          <div style={{...buttonGroupStyle, gridTemplateColumns: isMobile ? '1fr' : '1fr 1.5fr'}}>
            <button 
              style={{...cartButtonStyle, padding: isMobile ? '15px' : '18px', fontSize: isMobile ? '15px' : '16px'}} 
              onClick={handleAddToCart}
              disabled={isSoldOut}
            >
              장바구니 담기
            </button>
            <button 
              style={{...buyButtonStyle, padding: isMobile ? '15px' : '18px', fontSize: isMobile ? '15px' : '16px'}} 
              onClick={handleBuyNow}
              disabled={isSoldOut}
            >
              {isSoldOut ? '품절된 상품입니다' : '바로 구매하기'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 스타일 오브젝트
const containerStyle = {
  maxWidth: '1200px',
  margin: '60px auto',
  padding: '0 20px',
};

const contentWrapperStyle = {
  display: 'grid',
  gridTemplateColumns: '1.2fr 1fr',
  gap: '60px',
  alignItems: 'center', // 상단 정렬에서 중앙 정렬로 변경
};

const imageSectionStyle = {
  background: '#F8FAFC',
  borderRadius: '24px',
  overflow: 'hidden',
  boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
  aspectRatio: '1/1', // 일관된 비율 유지
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const productImageStyle = {
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
  display: 'block',
  transition: 'transform 0.5s ease',
  imageRendering: 'high-quality',
  WebkitImageRendering: '-webkit-optimize-contrast',
};

const infoSectionStyle = {
  padding: '20px 0',
};

const headerStyle = {
  marginBottom: '30px',
};

const categoryStyle = {
  fontSize: '14px',
  fontWeight: '800',
  color: '#007BFF',
  textTransform: 'uppercase',
  letterSpacing: '2px',
};

const titleStyle = {
  fontSize: '36px',
  fontWeight: '900',
  color: '#0A2540',
  margin: '15px 0',
  lineHeight: '1.2',
};

const priceStyle = {
  fontSize: '28px',
  fontWeight: '800',
  color: '#1E293B',
};

const dividerStyle = {
  height: '1px',
  background: '#E2E8F0',
  margin: '30px 0',
};

const descriptionSectionStyle = {
  marginBottom: '30px',
};

const descriptionStyle = {
  fontSize: '16px',
  lineHeight: '1.8',
  color: '#64748B',
  margin: 0,
};

const optionSectionStyle = {
  marginBottom: '30px',
};

const optionTitleStyle = {
  fontSize: '16px',
  fontWeight: '700',
  color: '#475569',
  marginBottom: '15px',
};

const quantitySelectorStyle = {
  display: 'flex',
  alignItems: 'center',
  width: 'fit-content',
  border: '1px solid #CBD5E1',
  borderRadius: '8px',
  overflow: 'hidden',
};

const quantityBtnStyle = {
  width: '40px',
  height: '40px',
  background: '#F8FAFC',
  border: 'none',
  fontSize: '20px',
  cursor: 'pointer',
  transition: 'background 0.2s',
  outline: 'none',
};

const quantityValueStyle = {
  width: '50px',
  textAlign: 'center',
  fontWeight: '700',
  fontSize: '16px',
  color: '#1E293B',
};

const totalPriceSectionStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '40px',
};

const totalLabelStyle = {
  fontSize: '18px',
  fontWeight: '700',
  color: '#475569',
};

const totalValueStyle = {
  fontSize: '32px',
  fontWeight: '900',
  color: '#0A2540',
};

const buttonGroupStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1.5fr',
  gap: '15px',
};

const cartButtonStyle = {
  padding: '18px',
  borderRadius: '12px',
  fontSize: '16px',
  fontWeight: '800',
  border: '2px solid #0A2540',
  background: 'transparent',
  color: '#0A2540',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
};

const buyButtonStyle = {
  padding: '18px',
  borderRadius: '12px',
  fontSize: '16px',
  fontWeight: '800',
  border: 'none',
  background: '#0A2540',
  color: '#FFFFFF',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  boxShadow: '0 10px 20px rgba(10, 37, 64, 0.15)',
};

export default ProductDetail;
