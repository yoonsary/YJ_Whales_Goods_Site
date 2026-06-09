import React, { useState, useEffect } from 'react';
import logo from '../img/logo.png';

function Navbar({ setPage, cartCount, user, onLogin, onLogout }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleNavigate = (page) => {
    setPage(page);
    setIsMobileMenuOpen(false);
  };

  return (
    <nav style={{...navStyle, padding: isMobile ? '10px 15px' : '10px 40px'}}>
      <div style={brandContainerStyle} onClick={() => handleNavigate('home')}>
        <img src={logo} alt="YJ Whales Logo" style={{...logoImgStyle, height: isMobile ? '40px' : '50px'}} />
        <div style={{...logoTextStyle, fontSize: isMobile ? '18px' : '22px'}}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            YJ <span style={{ color: '#FFFFFF', marginLeft: '6px' }}>WHALES</span>
          </div>
          <div style={subTextStyle}>GOODS STORE</div>
        </div>
      </div>

      {!isMobile ? (
        <div style={menuStyle}>
          <span style={linkStyle} onClick={() => handleNavigate('home')}>홈</span>
          <span style={linkStyle} onClick={() => handleNavigate('store')}>스토어</span>
          <span style={linkStyle} onClick={() => handleNavigate('inquiry')}>주문조회</span>
          <div style={cartContainerStyle} onClick={() => handleNavigate('cart')}>
            <span style={cartBtnStyle}>
              장바구니
              {cartCount > 0 && <span style={badgeStyle}>{cartCount}</span>}
            </span>
          </div>
          
          <div style={authSectionStyle}>
            {user ? (
              <div style={userProfileStyle}>
                <img 
                  src={user.user_metadata?.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png"} 
                  alt="Avatar" 
                  style={avatarStyle} 
                />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={usernameStyle}>{user.user_metadata?.full_name || user.user_metadata?.custom_claims?.global_name || "사용자"}</span>
                  <span style={{ fontSize: '10px', color: '#A0AEC0' }}>{user.email}</span>
                </div>
                <button style={logoutBtnStyle} onClick={onLogout}>로그아웃</button>
              </div>
            ) : (
              <button style={loginBtnStyle} onClick={onLogin}>
                <svg width="18" height="18" viewBox="0 0 127.14 96.36" fill="white" xmlns="http://www.w3.org/2000/svg">
                  <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.71,32.65-1.82,56.6.48,80.05a105.73,105.73,0,0,0,32.06,16.15,77.7,77.7,0,0,0,6.89-11.11,68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1,105.25,105.25,0,0,0,32.06-16.15C129.58,50.49,124.38,27.05,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z"/>
                </svg>
                로그인
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div style={cartContainerStyle} onClick={() => handleNavigate('cart')}>
            <div style={{...cartBtnStyle, padding: '8px 12px'}}>
              🛒
              {cartCount > 0 && <span style={badgeStyle}>{cartCount}</span>}
            </div>
          </div>
          <button 
            style={hamburgerBtnStyle} 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      )}

      {/* 모바일 메뉴 드로어 */}
      {isMobile && isMobileMenuOpen && (
        <div style={mobileDrawerStyle}>
          <div style={mobileMenuLinksStyle}>
            <span style={mobileLinkStyle} onClick={() => handleNavigate('home')}>홈</span>
            <span style={mobileLinkStyle} onClick={() => handleNavigate('store')}>스토어</span>
            <span style={mobileLinkStyle} onClick={() => handleNavigate('inquiry')}>주문조회</span>
            <span style={mobileLinkStyle} onClick={() => handleNavigate('cart')}>장바구니 ({cartCount})</span>
          </div>
          <div style={mobileAuthSectionStyle}>
            {user ? (
              <div style={mobileUserProfileStyle}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '15px' }}>
                  <img 
                    src={user.user_metadata?.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png"} 
                    alt="Avatar" 
                    style={avatarStyle} 
                  />
                  <div>
                    <div style={usernameStyle}>{user.user_metadata?.full_name || "사용자"}</div>
                    <div style={{ fontSize: '11px', color: '#A0AEC0' }}>{user.email}</div>
                  </div>
                </div>
                <button style={{...logoutBtnStyle, width: '100%', padding: '10px'}} onClick={() => { onLogout(); setIsMobileMenuOpen(false); }}>로그아웃</button>
              </div>
            ) : (
              <button style={{...loginBtnStyle, width: '100%', justifyContent: 'center', padding: '12px'}} onClick={() => { onLogin(); setIsMobileMenuOpen(false); }}>
                로그인
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

const hamburgerBtnStyle = {
  background: 'none',
  border: 'none',
  color: 'white',
  fontSize: '24px',
  cursor: 'pointer',
  padding: '5px',
};

const mobileDrawerStyle = {
  position: 'absolute',
  top: '100%',
  left: 0,
  width: '100%',
  background: '#0A2540',
  padding: '20px',
  boxShadow: '0 10px 20px rgba(0,0,0,0.2)',
  zIndex: 999,
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
  borderTop: '1px solid rgba(255,255,255,0.1)',
  boxSizing: 'border-box', // [추가] 패딩 때문에 너비가 100%를 넘지 않도록 설정
};

const mobileMenuLinksStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '15px',
};

const mobileLinkStyle = {
  fontSize: '18px',
  fontWeight: '800',
  color: '#FFFFFF',
  padding: '10px 0',
  borderBottom: '1px solid rgba(255,255,255,0.05)',
};

const mobileAuthSectionStyle = {
  marginTop: '10px',
  paddingTop: '20px',
  borderTop: '1px solid rgba(255,255,255,0.1)',
};

const mobileUserProfileStyle = {
  display: 'flex',
  flexDirection: 'column',
};

// 스포티하고 깔끔한 네이비&화이트 스타일링
const navStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '10px 40px',
  background: '#0A2540', // 양주 웨일즈 메인 블루
  color: '#FFFFFF',
  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
  position: 'sticky',
  top: 0,
  zIndex: 1000,
};

const brandContainerStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '15px',
  cursor: 'pointer',
};

const logoImgStyle = {
  height: '50px',
  width: 'auto',
  objectFit: 'contain',
};

const logoTextStyle = {
  fontSize: '22px',
  fontWeight: '900',
  letterSpacing: '0.5px',
  lineHeight: '1.2',
  color: '#FFFFFF',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
};

const subTextStyle = {
  fontSize: '10px',
  color: '#A0AEC0',
  marginTop: '2px',
  letterSpacing: '2px',
  textAlign: 'center',
  width: '100%',
};

const menuStyle = {
  display: 'flex',
  gap: '30px',
  alignItems: 'center'
};

const linkStyle = {
  cursor: 'pointer',
  fontWeight: '700',
  fontSize: '14px',
  transition: 'all 0.3s ease',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const cartContainerStyle = {
  position: 'relative',
  cursor: 'pointer',
};

const cartBtnStyle = {
  background: 'rgba(255, 255, 255, 0.1)',
  padding: '8px 16px',
  borderRadius: '8px',
  fontSize: '13px',
  fontWeight: '800',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  transition: 'background 0.3s ease',
};

const badgeStyle = {
  background: '#EF4444', 
  color: '#fff',
  borderRadius: '50%',
  minWidth: '16px',
  height: '16px',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  fontSize: '9px',
  fontWeight: 'bold',
};

const authSectionStyle = {
  display: 'flex',
  alignItems: 'center',
  borderLeft: '1px solid rgba(255, 255, 255, 0.2)',
  paddingLeft: '30px',
  marginLeft: '10px',
};

const loginBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  background: '#5865F2', // Discord Blurple
  color: '#FFFFFF',
  border: 'none',
  padding: '8px 16px',
  borderRadius: '6px',
  fontSize: '13px',
  fontWeight: '700',
  cursor: 'pointer',
  transition: 'background 0.3s ease',
};

const discordIconStyle = {
  width: '18px',
  height: '18px',
  filter: 'brightness(0) invert(1)',
};

const userProfileStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
};

const avatarStyle = {
  width: '32px',
  height: '32px',
  borderRadius: '50%',
  border: '2px solid #5865F2',
};

const usernameStyle = {
  fontSize: '14px',
  fontWeight: '600',
};

const logoutBtnStyle = {
  background: 'transparent',
  color: '#A0AEC0',
  border: '1px solid #4A5568',
  padding: '4px 10px',
  borderRadius: '4px',
  fontSize: '11px',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
};

export default Navbar;