import React, { useState, useEffect } from 'react';

function Cart({ cart, setPage, addToCart, removeFromCart, showConfirm }) {
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 768;

  const calculateTotal = () => {
    return cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  };

  const handleUpdateQuantity = (product, delta) => {
    addToCart(product, delta);
  };

  const handleDeleteItem = (productId) => {
    showConfirm('장바구니에서 삭제하시겠습니까?', () => {
      removeFromCart(productId);
    });
  };

  return (
    <div style={{...containerStyle, margin: isMobile ? '20px auto' : '40px auto'}}>
      <h2 style={{...titleStyle, fontSize: isMobile ? '22px' : '28px', marginBottom: isMobile ? '20px' : '30px'}}>장바구니</h2>
      
      {cart.length === 0 ? (
        <div style={emptyCartStyle}>
          <p>장바구니가 비어 있습니다.</p>
          <button style={goStoreBtnStyle} onClick={() => setPage('store')}>쇼핑하러 가기</button>
        </div>
      ) : (
        <div style={{...splitLayoutStyle, gridTemplateColumns: isMobile ? '1fr' : '1fr 350px', gap: isMobile ? '20px' : '40px'}}>
          {/* 좌측: 상품 리스트 */}
          <div style={itemsListStyle}>
            {cart.map((item, idx) => (
              <div key={idx} style={{...cartItemStyle, padding: isMobile ? '15px' : '20px', gap: isMobile ? '12px' : '20px', flexDirection: 'row', flexWrap: 'wrap'}}>
                <img src={item.product.img} alt={item.product.name} style={{...itemImgStyle, width: isMobile ? '60px' : '80px', height: isMobile ? '60px' : '80px'}} />
                <div style={{...itemInfoStyle, minWidth: isMobile ? 'calc(100% - 100px)' : 'auto'}}>
                  <h4 style={{...itemNameStyle, fontSize: isMobile ? '14px' : '16px'}}>{item.product.name}</h4>
                  <p style={itemPriceStyle}>{item.product.price.toLocaleString()}원</p>
                </div>
                
                <div style={{ display: 'flex', width: isMobile ? '100%' : 'auto', justifyContent: 'space-between', alignItems: 'center', marginTop: isMobile ? '10px' : '0', paddingLeft: isMobile ? '72px' : '0' }}>
                  <div style={quantityControlStyle}>
                    <button style={{...qtyBtnStyle, width: isMobile ? '28px' : '30px', height: isMobile ? '28px' : '30px'}} onClick={() => handleUpdateQuantity(item.product, -1)} disabled={item.quantity <= 1}>-</button>
                    <span style={{...qtyValueStyle, width: isMobile ? '35px' : '40px'}}>{item.quantity}</span>
                    <button style={{...qtyBtnStyle, width: isMobile ? '28px' : '30px', height: isMobile ? '28px' : '30px'}} onClick={() => handleUpdateQuantity(item.product, 1)} disabled={item.quantity >= Math.min(3, item.product.inventory ?? 3)}>+</button>
                  </div>
                  <div style={{...itemTotalStyle, width: isMobile ? 'auto' : '120px', fontSize: isMobile ? '16px' : '18px'}}>
                    {(item.product.price * item.quantity).toLocaleString()}원
                  </div>
                </div>

                <button 
                  onClick={() => handleDeleteItem(item.product.id)}
                  style={{...deleteItemBtnStyle, position: isMobile ? 'absolute' : 'static', top: '10px', right: '10px'}}
                  title="삭제"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* 우측: 결제 정보 요약 */}
          <div style={{...summaryContainerStyle, position: isMobile ? 'static' : 'sticky'}}>
            <div style={{...summaryBoxStyle, padding: isMobile ? '20px' : '30px'}}>
              <h3 style={summaryTitleStyle}>결제 정보</h3>
              <div style={summaryRowStyle}>
                <span>총 상품 금액</span>
                <span>{calculateTotal().toLocaleString()}원</span>
              </div>
              <div style={dividerStyle} />
              <div style={totalRowStyle}>
                <span>총 결제 금액</span>
                <span style={{...totalAmountStyle, fontSize: isMobile ? '20px' : '24px'}}>{calculateTotal().toLocaleString()}원</span>
              </div>
              <p style={{ fontSize: '11px', color: '#64748B', textAlign: 'center', marginBottom: '20px' }}>
                * 본 상품은 현장 수령 또는 선입금 예약 상품입니다.
              </p>
              <button style={{...orderBtnStyle, padding: isMobile ? '15px' : '18px', fontSize: isMobile ? '16px' : '18px'}} onClick={() => setPage('checkout')}>
                예약/주문하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const containerStyle = {
  maxWidth: '1200px',
  margin: '40px auto',
  padding: '0 20px',
};

const titleStyle = {
  fontSize: '28px',
  fontWeight: '900',
  color: '#0A2540',
  marginBottom: '30px',
  borderBottom: '2px solid #0A2540',
  paddingBottom: '10px',
};

const emptyCartStyle = {
  textAlign: 'center',
  padding: '100px 0',
  color: '#64748B',
};

const goStoreBtnStyle = {
  marginTop: '20px',
  padding: '12px 30px',
  background: '#0A2540',
  color: '#fff',
  border: 'none',
  borderRadius: '8px',
  fontWeight: 'bold',
  cursor: 'pointer',
};

const splitLayoutStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 350px',
  gap: '40px',
  alignItems: 'start',
};

const itemsListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '15px',
};

const cartItemStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '20px',
  background: '#fff',
  borderRadius: '12px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
  gap: '20px',
  position: 'relative',
};

const itemImgStyle = {
  width: '80px',
  height: '80px',
  objectFit: 'cover',
  borderRadius: '8px',
};

const itemInfoStyle = {
  flex: 1,
};

const itemNameStyle = {
  fontSize: '16px',
  fontWeight: '700',
  margin: '0 0 5px 0',
  color: '#1E293B',
};

const itemPriceStyle = {
  fontSize: '14px',
  color: '#64748B',
  margin: 0,
};

const quantityControlStyle = {
  display: 'flex',
  alignItems: 'center',
  border: '1px solid #E2E8F0',
  borderRadius: '6px',
  overflow: 'hidden',
};

const qtyBtnStyle = {
  width: '30px',
  height: '30px',
  border: 'none',
  background: '#F8FAFC',
  cursor: 'pointer',
};

const qtyValueStyle = {
  width: '40px',
  textAlign: 'center',
  fontSize: '14px',
  fontWeight: 'bold',
};

const itemTotalStyle = {
  width: '120px',
  textAlign: 'right',
  fontSize: '18px',
  fontWeight: '800',
  color: '#0A2540',
};

const summaryContainerStyle = {
  position: 'sticky',
  top: '100px',
};

const summaryBoxStyle = {
  background: '#fff',
  padding: '30px',
  borderRadius: '16px',
  boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
  border: '1px solid #F1F5F9',
};

const summaryTitleStyle = {
  fontSize: '18px',
  fontWeight: '800',
  marginBottom: '20px',
  color: '#0A2540',
};

const summaryRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  fontSize: '14px',
  color: '#64748B',
  marginBottom: '12px',
};

const dividerStyle = {
  height: '1px',
  background: '#E2E8F0',
  margin: '20px 0',
};

const totalRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '30px',
};

const totalAmountStyle = {
  fontSize: '24px',
  fontWeight: '900',
  color: '#007BFF',
};

const orderBtnStyle = {
  width: '100%',
  padding: '18px',
  background: '#0A2540',
  color: '#fff',
  border: 'none',
  borderRadius: '12px',
  fontSize: '18px',
  fontWeight: '900',
  cursor: 'pointer',
  transition: 'background 0.3s ease',
  boxShadow: '0 4px 12px rgba(10, 37, 64, 0.2)',
};

const deleteItemBtnStyle = {
  background: 'none',
  border: 'none',
  color: '#94A3B8',
  fontSize: '24px',
  cursor: 'pointer',
  padding: '0 10px',
  lineHeight: 1,
  transition: 'color 0.2s',
  ':hover': {
    color: '#EF4444',
  }
};

export default Cart;
