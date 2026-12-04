import React, { useState, useEffect } from 'react';

function Store({ setPage, products, addToCart, showAlert }) {
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [filter, setFilter] = useState('all');     // 'all' or 'on_sale'
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 768;

  const filteredProducts = products.filter(p => {
    if (filter === 'on_sale') return p.status === 'on_sale';
    return true;
  });

  const formatPrice = (price) => price.toLocaleString() + '원';

  const handleProductClick = (id) => {
    setPage(`product/${id}`);
  };

  const handleOrderNow = (e, product) => {
    e.stopPropagation(); // 카드 클릭 이벤트 전파 방지
    const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
    
    if (isSoldOut) {
      showAlert?.('품절된 상품은 주문할 수 없습니다.');
      return;
    }
    
    addToCart(product, 1);
    setPage('checkout');
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: isMobile ? '20px 15px' : '40px 20px' }}>
      <header style={{...headerStyle, marginBottom: isMobile ? '20px' : '40px', paddingBottom: isMobile ? '20px' : '30px'}}>
        <div>
          <h2 style={{ fontSize: isMobile ? '24px' : '32px', fontWeight: '900', margin: 0, color: '#0A2540' }}>스토어</h2>
          <p style={{ color: '#64748B', marginTop: '8px', fontSize: isMobile ? '13px' : '16px' }}>YJ Whales의 모든 공식 굿즈를 한눈에 확인하세요.</p>
        </div>
      </header>

      {/* 필터 및 뷰 토글 바 */}
      <div style={{...toolbarStyle, flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', gap: isMobile ? '15px' : '0'}}>
        <div style={filterGroupStyle}>
          <button 
            style={filter === 'all' ? activeFilterStyle : inactiveFilterStyle} 
            onClick={() => setFilter('all')}
          >
            전체상품
          </button>
          <button 
            style={filter === 'on_sale' ? activeFilterStyle : inactiveFilterStyle} 
            onClick={() => setFilter('on_sale')}
          >
            판매중
          </button>
        </div>

        <div style={{...viewToggleGroupStyle, width: isMobile ? '100%' : 'auto', justifyContent: isMobile ? 'center' : 'flex-start'}}>
          <button 
            style={{...viewMode === 'grid' ? activeViewBtnStyle : inactiveViewBtnStyle, flex: isMobile ? 1 : 'none'}}
            onClick={() => setViewMode('grid')}
            title="그리드 뷰"
          >
            {isMobile ? '그리드 뷰' : '田'}
          </button>
          <button 
            style={{...viewMode === 'list' ? activeViewBtnStyle : inactiveViewBtnStyle, flex: isMobile ? 1 : 'none'}}
            onClick={() => setViewMode('list')}
            title="리스트 뷰"
          >
            {isMobile ? '리스트 뷰' : '目'}
          </button>
        </div>
      </div>

      {/* 상품 리스트 영역 */}
      {viewMode === 'grid' ? (
        <div style={{...gridContainerStyle, gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fill, minmax(260px, 1fr))', gap: isMobile ? '15px' : '30px'}}>
          {filteredProducts.map(product => {
            const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
            return (
              <div key={product.id} style={gridCardStyle} onClick={() => handleProductClick(product.id)}>
                <div style={gridImageWrapperStyle}>
                  <img src={product.img} alt={product.name} style={gridImageStyle} />
                  {isSoldOut && <div style={{...soldOutOverlayStyle, fontSize: isMobile ? '14px' : '20px'}}>품절</div>}
                </div>
                <div style={{...gridInfoStyle, padding: isMobile ? '12px' : '20px'}}>
                  <span style={categoryTagStyle}>{product.category}</span>
                  <h4 style={{...productNameStyle, fontSize: isMobile ? '14px' : '16px', height: isMobile ? '40px' : '44px'}}>{product.name}</h4>
                  <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', marginTop: '10px', gap: isMobile ? '8px' : '0' }}>
                    <p style={{...productPriceStyle, fontSize: isMobile ? '15px' : '18px', margin: 0}}>{formatPrice(product.price)}</p>
                    <button 
                      style={{...orderNowBtnStyle(isSoldOut), width: isMobile ? '100%' : 'auto', padding: isMobile ? '6px 10px' : '8px 16px'}}
                      onClick={(e) => handleOrderNow(e, product)}
                    >
                      주문
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={listContainerStyle}>
          {filteredProducts.map(product => {
            const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
            return (
              <div key={product.id} style={{...listRowStyle, padding: isMobile ? '10px' : '15px 25px'}} onClick={() => handleProductClick(product.id)}>
                <img src={product.img} alt={product.name} style={{...listImageStyle, width: isMobile ? '60px' : '80px', height: isMobile ? '60px' : '80px'}} />
                <div style={listInfoStyle}>
                  <span style={{...categoryTagStyle, fontSize: '9px'}}>{product.category}</span>
                  <h4 style={{...listProductNameStyle, fontSize: isMobile ? '14px' : '16px'}}>{product.name}</h4>
                </div>
                <div style={{...listPriceActionStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '5px' : '30px', alignItems: isMobile ? 'flex-end' : 'center'}}>
                  <p style={{...productPriceStyle, fontSize: isMobile ? '14px' : '18px', margin: 0}}>{formatPrice(product.price)}</p>
                  {!isMobile && (
                    <button 
                      style={orderNowBtnStyle(isSoldOut)}
                      onClick={(e) => handleOrderNow(e, product)}
                    >
                      즉시 주문
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredProducts.length === 0 && (
        <div style={{ textAlign: 'center', padding: '100px 0', color: '#94A3B8' }}>
          해당 조건의 상품이 없습니다.
        </div>
      )}
    </div>
  );
}

// 스타일 오브젝트
const headerStyle = {
  marginBottom: '40px',
  borderBottom: '2px solid #F1F5F9',
  paddingBottom: '30px',
};

const toolbarStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '30px',
};

const filterGroupStyle = {
  display: 'flex',
  gap: '10px',
};

const filterBaseStyle = {
  padding: '8px 20px',
  borderRadius: '20px',
  fontSize: '14px',
  fontWeight: '600',
  cursor: 'pointer',
  transition: 'all 0.2s',
  borderWidth: '1px',
  borderStyle: 'solid',
};

const activeFilterStyle = {
  ...filterBaseStyle,
  background: '#0A2540',
  color: '#FFFFFF',
  borderColor: '#0A2540',
};

const inactiveFilterStyle = {
  ...filterBaseStyle,
  background: '#FFFFFF',
  color: '#64748B',
  borderColor: '#E2E8F0',
};

const viewToggleGroupStyle = {
  display: 'flex',
  background: '#F1F5F9',
  padding: '4px',
  borderRadius: '8px',
};

const viewBtnBaseStyle = {
  width: '36px',
  height: '36px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '18px',
  transition: 'all 0.2s',
};

const activeViewBtnStyle = {
  ...viewBtnBaseStyle,
  background: '#FFFFFF',
  color: '#0A2540',
  boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
};

const inactiveViewBtnStyle = {
  ...viewBtnBaseStyle,
  background: 'transparent',
  color: '#94A3B8',
};

const gridContainerStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
  gap: '30px',
};

const gridCardStyle = {
  background: '#FFFFFF',
  borderRadius: '16px',
  overflow: 'hidden',
  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
  border: '1px solid #F1F5F9',
  cursor: 'pointer',
  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
  ':hover': { transform: 'translateY(-5px)', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' },
};

const gridImageWrapperStyle = {
  position: 'relative',
  aspectRatio: '1/1',
  background: '#F8FAFC',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const gridImageStyle = {
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
  /* 선명도 우선 렌더링 설정 */
  imageRendering: 'high-quality',
  WebkitImageRendering: '-webkit-optimize-contrast',
  MsInterpolationMode: 'bicubic',
};

const gridInfoStyle = {
  padding: '20px',
};

const productNameStyle = {
  fontSize: '16px',
  fontWeight: '700',
  margin: '8px 0',
  color: '#1E293B',
  height: '44px',
  overflow: 'hidden',
};

const productPriceStyle = {
  fontSize: '18px',
  fontWeight: '900',
  color: '#007BFF',
  margin: '0 0 15px 0',
};

const categoryTagStyle = {
  fontSize: '11px',
  fontWeight: '800',
  color: '#94A3B8',
  textTransform: 'uppercase',
  letterSpacing: '1px',
};

const detailBtnStyle = {
  width: '100%',
  padding: '12px',
  background: '#F1F5F9',
  color: '#0A2540',
  border: 'none',
  borderRadius: '8px',
  fontWeight: '700',
  cursor: 'pointer',
  transition: 'all 0.2s',
};

const soldOutOverlayStyle = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  background: 'rgba(255,255,255,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '20px',
  fontWeight: '900',
  color: '#0A2540',
};

// 리스트 뷰 스타일
const listContainerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '15px',
};

const listRowStyle = {
  display: 'flex',
  alignItems: 'center',
  padding: '15px 25px',
  background: '#FFFFFF',
  borderRadius: '12px',
  border: '1px solid #F1F5F9',
  gap: '20px',
  cursor: 'pointer',
  transition: 'all 0.2s',
  ':hover': { background: '#F8FAFC' },
};

const listImageStyle = {
  width: '80px',
  height: '80px',
  objectFit: 'cover',
  borderRadius: '8px',
  /* 선명도 우선 렌더링 설정 */
  imageRendering: 'high-quality',
  WebkitImageRendering: '-webkit-optimize-contrast',
};

const listInfoStyle = {
  flex: 1,
};

const listProductNameStyle = {
  fontSize: '16px',
  fontWeight: '700',
  margin: '5px 0 0 0',
  color: '#1E293B',
};

const listPriceActionStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '30px',
};

const detailBtnSmallStyle = {
  padding: '8px 16px',
  background: '#F1F5F9',
  color: '#0A2540',
  border: 'none',
  borderRadius: '6px',
  fontWeight: '700',
  fontSize: '13px',
  cursor: 'pointer',
};

const orderNowBtnStyle = (isSoldOut) => ({
  padding: '8px 16px',
  background: isSoldOut ? '#E2E8F0' : '#0A2540',
  color: isSoldOut ? '#94A3B8' : '#FFFFFF',
  border: 'none',
  borderRadius: '8px',
  fontWeight: '700',
  fontSize: '13px',
  cursor: isSoldOut ? 'default' : 'pointer',
  transition: 'all 0.2s',
  whiteSpace: 'nowrap',
});

export default Store;
