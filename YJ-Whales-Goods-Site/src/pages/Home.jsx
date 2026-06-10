import React, { useState, useEffect } from 'react';

const BANNERS = [
  {
    id: 1,
    title: "시즌 11 YJ Whales 패키지",
    sub: "이터널리턴 상점에서 만나보세요",
    img: "https://xzkrnqlkgkbonfkmzgry.supabase.co/storage/v1/object/public/product-images/banner%20package.png",
    link: "store",
    clickable: false,
    size: "contain", // 이미지 전체가 다 보이게 함
    position: "left center" // 오른쪽 정렬
  }
];

function Home({ setPage, products = [], addToCart }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [newGoodsIndex, setNewGoodsIndex] = useState(0);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 768;
  const itemsPerPage = isMobile ? 1 : 4;

  const handleOrderNow = (e, product) => {
    e.stopPropagation();
    const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
    
    if (isSoldOut) {
      addToCart(product, 1);
      return;
    }
    
    addToCart(product, 1);
    setPage('checkout');
  };

  useEffect(() => {
    if (BANNERS.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % BANNERS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [currentSlide]);

  const nextSlide = (e) => {
    e.stopPropagation();
    if (BANNERS.length <= 1) return;
    setCurrentSlide((prev) => (prev + 1) % BANNERS.length);
  };

  const prevSlide = (e) => {
    e.stopPropagation();
    if (BANNERS.length <= 1) return;
    setCurrentSlide((prev) => (prev - 1 + BANNERS.length) % BANNERS.length);
  };

  const handleBannerClick = (banner) => {
    if (banner.clickable && banner.link) {
      setPage(banner.link);
    }
  };

  const NEW_PRODUCTS = products.filter(p => p.is_new);
  const maxIndex = Math.max(0, NEW_PRODUCTS.length - itemsPerPage);

  const nextNewGoods = () => {
    setNewGoodsIndex(prev => Math.min(prev + 1, maxIndex));
  };

  const prevNewGoods = () => {
    setNewGoodsIndex(prev => Math.max(prev - 1, 0));
  };

  return (
    <div style={{ background: '#FFFFFF' }}>
      
      {/* 캐러셀 히어로 배너 */}
      <div style={carouselContainerStyle}>
        <div style={{...carouselInnerStyle, borderRadius: isMobile ? '0' : '24px'}}>
          {BANNERS.map((banner, index) => (
            <div 
              key={banner.id} 
              style={{
                ...heroContainerStyle,
                backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${banner.img})`,
                backgroundSize: banner.size || 'cover',
                backgroundPosition: banner.position || 'center',
                opacity: index === currentSlide ? 1 : 0,
                visibility: index === currentSlide ? 'visible' : 'hidden',
                transform: `scale(${index === currentSlide ? 1 : 0.95})`,
                transition: 'all 1s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'absolute',
                borderRadius: isMobile ? '0' : '24px',
                overflow: 'hidden',
                cursor: banner.clickable ? 'pointer' : 'default'
              }}
              onClick={() => handleBannerClick(banner)}
            >
              <div style={{...heroContentStyle, textAlign: isMobile ? 'center' : 'left'}}>
                <span style={heroTagStyle}>OFFICIAL MERCH</span>
                <h1 style={{...heroTitleStyle, fontSize: isMobile ? '28px' : '48px'}}>{banner.title}</h1>
                <p style={{...heroSubTitleStyle, fontSize: isMobile ? '14px' : '18px', marginBottom: isMobile ? '20px' : '30px'}}>{banner.sub}</p>
                {banner.clickable && <button style={{...heroBtnStyle, padding: isMobile ? '12px 30px' : '15px 40px', fontSize: isMobile ? '14px' : '16px'}}>지금 구매하기</button>}
              </div>
            </div>
          ))}

          {BANNERS.length > 1 && (
            <>
              <button style={{...prevBtnStyle, left: isMobile ? '10px' : '30px'}} onClick={prevSlide}>❮</button>
              <button style={{...nextBtnStyle, right: isMobile ? '10px' : '30px'}} onClick={nextSlide}>❯</button>
            </>
          )}
        </div>
        
        {BANNERS.length > 1 && (
          <div style={{...indicatorContainerStyle, bottom: isMobile ? '15px' : '30px'}}>
            {BANNERS.map((_, i) => (
              <div 
                key={i} 
                style={{
                  ...indicatorStyle,
                  background: i === currentSlide ? '#0A2540' : 'rgba(10, 37, 64, 0.2)',
                  width: i === currentSlide ? '30px' : '8px'
                }}
                onClick={() => setCurrentSlide(i)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 신규 상품 리스트 섹션 (캐러셀 적용) */}
      <div style={{...sectionContainerStyle, padding: isMobile ? '40px 20px' : '80px 20px'}}>
        <div style={{...sectionHeaderStyle, flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'flex-end', gap: isMobile ? '15px' : '0'}}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: isMobile ? '100%' : 'auto', gap: '20px' }}>
            <h2 style={{...sectionTitleStyle, fontSize: isMobile ? '24px' : '32px'}}>신규 굿즈</h2>
            {NEW_PRODUCTS.length > itemsPerPage && (
              <div style={sliderControlStyle}>
                <button 
                  onClick={prevNewGoods} 
                  style={{...sliderBtnStyle, opacity: newGoodsIndex === 0 ? 0.3 : 1}}
                  disabled={newGoodsIndex === 0}
                >
                  ❮
                </button>
                <button 
                  onClick={nextNewGoods} 
                  style={{...sliderBtnStyle, opacity: newGoodsIndex >= maxIndex ? 0.3 : 1}}
                  disabled={newGoodsIndex >= maxIndex}
                >
                  ❯
                </button>
              </div>
            )}
          </div>
          <span style={{...moreBtnStyle, alignSelf: isMobile ? 'flex-end' : 'auto'}} onClick={() => setPage('store')}>전체 상품 보기 +</span>
        </div>

        <div style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ 
            display: 'flex', 
            gap: isMobile ? '15px' : '30px',
            transform: `translateX(calc(-${newGoodsIndex * (100 / itemsPerPage)}% - ${newGoodsIndex * (isMobile ? 15 : (30 * (itemsPerPage - 1) / itemsPerPage))}px))`,
            transition: 'transform 0.5s ease-in-out',
          }}>
            {NEW_PRODUCTS.map(product => {
              const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
              return (
                <div key={product.id} style={{ ...productCardStyle, flex: isMobile ? '0 0 100%' : `0 0 calc(${(100 / itemsPerPage)}% - ${(30 * (itemsPerPage - 1) / itemsPerPage)}px)`, minWidth: isMobile ? '100%' : '260px' }} onClick={() => setPage(`product/${product.id}`)}>
                  <div style={imageWrapperStyle}>
                    <img src={product.img} alt={product.name} style={imageStyle} />
                    {isSoldOut ? (
                       <span style={soldOutTagStyle}>품절</span>
                    ) : (
                       <span style={productTagStyle('NEW')}>NEW</span>
                    )}
                  </div>
                  <div style={productInfoStyle}>
                    <h4 style={productNameStyle}>{product.name}</h4>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <p style={productPriceStyle}>{product.price.toLocaleString()}원</p>
                      <button 
                        style={orderNowBtnStyle(isSoldOut)}
                        onClick={(e) => handleOrderNow(e, product)}
                      >
                        주문하기
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
}

// 스타일 오브젝트
const orderNowBtnStyle = (isSoldOut) => ({
  padding: '6px 12px',
  background: isSoldOut ? '#E2E8F0' : '#0A2540',
  color: isSoldOut ? '#94A3B8' : '#FFFFFF',
  border: 'none',
  borderRadius: '6px',
  fontWeight: '700',
  fontSize: '12px',
  cursor: isSoldOut ? 'default' : 'pointer',
  transition: 'all 0.2s',
  whiteSpace: 'nowrap',
});

const carouselContainerStyle = {
  width: '100%',
  position: 'relative',
  overflow: 'hidden',
  background: '#FFF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '20px 0',
};

const carouselInnerStyle = {
  width: 'calc(100% - 40px)',
  maxWidth: '1200px',
  aspectRatio: '1200 / 450', // 가로세로 비율 고정 (1200x450 비율 유지)
  position: 'relative',
  borderRadius: '24px',
  overflow: 'hidden',
  boxShadow: '0 20px 40px -10px rgba(0, 0, 0, 0.2)',
  margin: '0 20px',
};


const prevBtnStyle = {
  position: 'absolute',
  left: '30px',
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'rgba(255,255,255,0.2)',
  color: 'white',
  border: 'none',
  width: '44px',
  height: '44px',
  borderRadius: '50%',
  cursor: 'pointer',
  fontSize: '18px',
  zIndex: 10,
  transition: 'background 0.3s'
};

const nextBtnStyle = {
  ...prevBtnStyle,
  left: 'auto',
  right: '30px'
};

const indicatorContainerStyle = {
  position: 'absolute',
  bottom: '30px',
  left: '50%',
  transform: 'translateX(-50%)',
  display: 'flex',
  gap: '10px',
  zIndex: 10
};

const indicatorStyle = {
  height: '6px',
  borderRadius: '3px',
  cursor: 'pointer',
  transition: 'all 0.3s ease'
};

const heroContainerStyle = {
  width: '100%',
  height: '100%',
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  display: 'flex',
  alignItems: 'center',
  padding: '0 8%',
  color: '#FFFFFF',
  top: 0,
  left: 0
};

const heroContentStyle = {
  maxWidth: '600px',
  textAlign: 'left'
};

const heroTagStyle = {
  display: 'inline-block',
  background: '#007BFF',
  padding: '5px 12px',
  borderRadius: '4px',
  fontSize: '12px',
  fontWeight: 'bold',
  marginBottom: '15px',
  letterSpacing: '1px'
};

const heroTitleStyle = {
  fontSize: '48px',
  fontWeight: '900',
  margin: '0 0 15px 0',
  lineHeight: '1.1',
  textShadow: '0 4px 15px rgba(0,0,0,0.4)'
};

const heroSubTitleStyle = {
  fontSize: '18px',
  lineHeight: '1.5',
  marginBottom: '30px',
  opacity: '0.95',
  fontWeight: '400'
};

const heroBtnStyle = {
  background: '#FFFFFF',
  color: '#0A2540',
  border: 'none',
  padding: '15px 40px',
  borderRadius: '30px',
  fontWeight: '800',
  fontSize: '16px',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
};

const sectionContainerStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '80px 20px'
};

const sectionHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-end',
  marginBottom: '50px',
  borderBottom: '1px solid #EEE',
  paddingBottom: '20px'
};

const sectionTitleStyle = {
  fontSize: '32px',
  fontWeight: '800',
  margin: 0,
  color: '#1A1A1A'
};

const moreBtnStyle = {
  fontSize: '15px',
  color: '#888',
  cursor: 'pointer',
  fontWeight: '600',
  transition: 'color 0.3s'
};

const productGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
  gap: '30px'
};

const productCardStyle = {
  background: '#FFFFFF',
  borderRadius: '16px',
  overflow: 'hidden',
  boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
  border: '1px solid #F1F5F9',
  cursor: 'pointer',
  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
};

const imageWrapperStyle = {
  position: 'relative',
  background: '#F8FAFC',
  aspectRatio: '1/1',
  overflow: 'hidden',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const imageStyle = {
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
  transition: 'transform 0.4s ease',
  /* 선명도 우선 렌더링 설정 */
  imageRendering: 'high-quality',
  WebkitImageRendering: '-webkit-optimize-contrast',
  MsInterpolationMode: 'bicubic',
};

const productTagStyle = (tag) => ({
  position: 'absolute',
  top: '12px',
  left: '12px',
  background: '#52C41A',
  color: '#FFF',
  padding: '4px 10px',
  borderRadius: '6px',
  fontSize: '11px',
  fontWeight: 'bold',
  zIndex: 2,
  boxShadow: '0 2px 5px rgba(0,0,0,0.1)'
});

const soldOutTagStyle = {
  position: 'absolute',
  top: '12px',
  left: '12px',
  background: 'rgba(148, 163, 184, 0.9)',
  color: '#FFF',
  padding: '4px 10px',
  borderRadius: '6px',
  fontSize: '11px',
  fontWeight: 'bold',
  zIndex: 2
};

const productInfoStyle = {
  padding: '20px',
  textAlign: 'left',
};

const productNameStyle = {
  fontSize: '17px',
  fontWeight: '600',
  margin: '0 0 10px 0',
  color: '#333',
  lineHeight: '1.4'
};

const productPriceStyle = {
  fontSize: '20px',
  fontWeight: '900',
  color: '#0A2540',
  margin: 0
};

const sliderControlStyle = {
  display: 'flex',
  gap: '10px',
};

const sliderBtnStyle = {
  width: '32px',
  height: '32px',
  borderRadius: '50%',
  border: '1px solid #E2E8F0',
  background: '#FFF',
  color: '#0A2540',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontSize: '14px',
  transition: 'all 0.2s',
};

export default Home;
