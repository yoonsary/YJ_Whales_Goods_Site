import React from 'react';
import logo from '../img/logo.png';

function Navbar({ setPage, cartCount, user, onLogin, onLogout }) {
  return (
    <nav style={navStyle}>
      <div style={brandContainerStyle} onClick={() => setPage('home')}>
        <img src={logo} alt="YJ Whales Logo" style={logoImgStyle} />
        <div style={logoTextStyle}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            YJ <span style={{ color: '#FFFFFF', marginLeft: '6px' }}>WHALES</span>
          </div>
          <div style={subTextStyle}>GOODS STORE</div>
        </div>
      </div>
      <div style={menuStyle}>
        <span style={linkStyle} onClick={() => setPage('home')}>홈</span>
        <span style={linkStyle} onClick={() => setPage('store')}>스토어</span>
        <span style={linkStyle} onClick={() => setPage('inquiry')}>주문조회</span>
        <div style={cartContainerStyle} onClick={() => setPage('cart')}>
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
    </nav>
  );
}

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