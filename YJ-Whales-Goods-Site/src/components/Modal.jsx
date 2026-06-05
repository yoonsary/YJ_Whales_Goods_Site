import React from 'react';

function Modal({ isOpen, message, onClose, onConfirm, title = "알림", type = "alert" }) {
  if (!isOpen) return null;

  const isConfirm = type === "confirm";

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>{title}</h3>
          <button style={closeBtnStyle} onClick={onClose}>&times;</button>
        </div>
        <div style={bodyStyle}>
          <p style={messageStyle}>{message}</p>
        </div>
        <div style={footerStyle}>
          {isConfirm ? (
            <div style={buttonGroupStyle}>
              <button style={cancelBtnStyle} onClick={onClose}>취소</button>
              <button style={confirmBtnStyle} onClick={() => { onConfirm(); onClose(); }}>확인</button>
            </div>
          ) : (
            <button style={confirmBtnStyle} onClick={onClose}>확인</button>
          )}
        </div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 2000,
  backdropFilter: 'blur(4px)',
};

const modalStyle = {
  backgroundColor: '#FFFFFF',
  borderRadius: '16px',
  width: '90%',
  maxWidth: '400px',
  boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
  overflow: 'hidden',
  animation: 'modalFadeIn 0.3s ease-out',
};

const headerStyle = {
  padding: '20px 24px',
  borderBottom: '1px solid #F1F5F9',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const titleStyle = {
  margin: 0,
  fontSize: '18px',
  fontWeight: '800',
  color: '#0A2540',
};

const closeBtnStyle = {
  background: 'none',
  border: 'none',
  fontSize: '24px',
  color: '#94A3B8',
  cursor: 'pointer',
  padding: 0,
  lineHeight: 1,
};

const bodyStyle = {
  padding: '30px 24px',
};

const messageStyle = {
  margin: 0,
  fontSize: '15px',
  color: '#475569',
  lineHeight: '1.6',
  whiteSpace: 'pre-wrap',
  textAlign: 'center',
};

const footerStyle = {
  padding: '16px 24px',
  borderTop: '1px solid #F1F5F9',
  display: 'flex',
  justifyContent: 'center', // 항상 가운데 정렬
};

const buttonGroupStyle = {
  display: 'flex',
  gap: '12px',
  width: '100%',
  justifyContent: 'center',
};

const confirmBtnStyle = {
  minWidth: '100px', // 최소 너비 설정
  padding: '12px 24px',
  background: '#0A2540',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: '8px',
  fontWeight: '700',
  fontSize: '15px',
  cursor: 'pointer',
  transition: 'background 0.2s',
};

const cancelBtnStyle = {
  minWidth: '100px',
  padding: '12px 24px',
  background: '#F1F5F9',
  color: '#475569',
  border: 'none',
  borderRadius: '8px',
  fontWeight: '700',
  fontSize: '15px',
  cursor: 'pointer',
  transition: 'background 0.2s',
};

export default Modal;
