import React, { useState, useEffect } from 'react';

function Footer({ setPage }) {
  const currentYear = new Date().getFullYear();
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 768;

  return (
    <footer style={{...footerStyle, padding: isMobile ? '60px 20px 30px 20px' : '80px 20px 40px 20px'}}>
      <div style={{...footerContentStyle, gridTemplateColumns: isMobile ? '1fr' : '1.5fr 1fr 1fr 1.5fr', textAlign: isMobile ? 'center' : 'left', gap: isMobile ? '30px' : '40px'}}>
        {/* Column 1: Brand & Bio */}
        <div style={{...columnStyle, alignItems: isMobile ? 'center' : 'flex-start'}}>
          <h2 style={footerLogoStyle}>YJ WHALES</h2>
          <p style={footerDescStyle}>
            YJ Whales 공식 굿즈 스토어입니다.
          </p>
          <div style={socialLinksStyle}>
            <a href="https://x.com/Yangju_Whale" target="_blank" rel="noreferrer" style={socialIconStyle}>X</a>
            <a href="https://discord.gg/tuN5x Jat53" target="_blank" rel="noreferrer" style={socialIconStyle}>Discord</a>
          </div>
        </div>

        {/* Column 2: Shopping */}
        <div style={columnStyle}>
          <h4 style={sectionTitleStyle}>SHOPPING</h4>
          <ul style={{...listStyle, alignItems: isMobile ? 'center' : 'flex-start'}}>
            <li style={listItemStyle} onClick={() => setPage('store')}>전체 상품</li>
          </ul>
        </div>

        {/* Column 3: Support */}
        <div style={columnStyle}>
          <h4 style={sectionTitleStyle}>SUPPORT</h4>
          <ul style={{...listStyle, alignItems: isMobile ? 'center' : 'flex-start'}}>
            <li style={listItemStyle} onClick={() => setPage('inquiry')}>주문 조회</li>
            <li style={listItemStyle} onClick={() => setPage('terms')}>이용약관</li>
            <li style={listItemStyle} onClick={() => setPage('privacy')}>개인정보처리방침</li>
          </ul>
        </div>

        {/* Column 4: Contact */}
        <div style={columnStyle}>
          <h4 style={sectionTitleStyle}>CONTACT</h4>
          <p style={contactTextStyle}>
            Whales Esports<br />
            경상북도 김천시 평화순환길 250-9<br />
            대표자: 하형석<br />
            이메일: ssjin3000@gmail.com<br />
          </p>
        </div>
      </div>

      <div style={footerBottomStyle}>
        <div style={{...bottomContentStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '10px' : '0'}}>
          <p style={copyrightStyle}>© {currentYear} YJ Whales. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
}

const footerStyle = {
  background: '#0A2540',
  padding: '80px 20px 40px 20px',
  color: '#FFFFFF',
  fontFamily: "'Pretendard', sans-serif",
};

const footerContentStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  display: 'grid',
  gridTemplateColumns: '1.5fr 1fr 1fr 1.5fr',
  gap: '40px',
  marginBottom: '60px',
};

const columnStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
};

const footerLogoStyle = {
  fontSize: '28px',
  fontWeight: '900',
  margin: 0,
  letterSpacing: '-0.5px',
  color: '#FFFFFF',
};

const footerDescStyle = {
  fontSize: '14px',
  color: '#94A3B8',
  lineHeight: '1.6',
  margin: 0,
};

const socialLinksStyle = {
  display: 'flex',
  gap: '15px',
  marginTop: '10px',
};

const socialIconStyle = {
  fontSize: '13px',
  color: '#FFFFFF',
  textDecoration: 'none',
  padding: '6px 12px',
  borderRadius: '20px',
  background: 'rgba(255, 255, 255, 0.1)',
  transition: 'all 0.2s',
  ':hover': {
    background: '#007BFF',
  }
};

const sectionTitleStyle = {
  fontSize: '14px',
  fontWeight: '800',
  color: '#007BFF',
  margin: 0,
  letterSpacing: '1.5px',
};

const listStyle = {
  listStyle: 'none',
  padding: 0,
  margin: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

const listItemStyle = {
  fontSize: '14px',
  color: '#CBD5E1',
  cursor: 'pointer',
  transition: 'color 0.2s',
  ':hover': { color: '#FFFFFF' }
};

const contactTextStyle = {
  fontSize: '13px',
  color: '#94A3B8',
  lineHeight: '1.8',
  margin: 0,
};

const footerBottomStyle = {
  borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  paddingTop: '30px',
};

const bottomContentStyle = {
  maxWidth: '1200px',
  margin: '0 auto',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const copyrightStyle = {
  fontSize: '13px',
  color: '#64748B',
  margin: 0,
};

const taglineStyle = {
  fontSize: '13px',
  color: '#64748B',
  margin: 0,
  fontStyle: 'italic',
};

export default Footer;