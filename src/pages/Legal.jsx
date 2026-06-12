import React from 'react';

const Legal = ({ type }) => {
  const isTerms = type === 'terms';

  return (
    <div style={containerStyle}>
      <header style={headerStyle}>
        <h1 style={titleStyle}>{isTerms ? '이용약관' : '개인정보처리방침'}</h1>
        <p style={subtitleStyle}>YJ Whales Goods Store 서비스 이용을 위한 안내입니다.</p>
      </header>

      <div style={contentBoxStyle}>
        {isTerms ? (
          <div style={textContainerStyle}>
            <h3>제 1 조 (목적)</h3>
            <p>본 약관은 YJ Whales(이하 "회사")가 운영하는 YJ Whales Goods Store(이하 "스토어")에서 제공하는 인터넷 관련 서비스(이하 "서비스")를 이용함에 있어 회사와 이용자의 권리, 의무 및 책임사항을 규정함을 목적으로 합니다.</p>

            <h3>제 2 조 (용어의 정의)</h3>
            <p>1. "스토어"란 회사가 재화 또는 용역을 이용자에게 제공하기 위하여 컴퓨터 등 정보통신설비를 이용하여 재화 등을 거래할 수 있도록 설정한 가상의 영업장을 말합니다.<br/>
               2. "이용자"란 스토어에 접속하여 본 약관에 따라 서비스를 받는 회원 및 비회원을 말합니다.</p>

            <h3>제 3 조 (약관의 명시와 개정)</h3>
            <p>회사는 관련 법령을 위배하지 않는 범위에서 본 약관을 개정할 수 있으며, 개정 시 적용일자 및 개정사유를 명시하여 현행약관과 함께 초기화면에 공지합니다.</p>

            <h3>제 4 조 (구매신청 및 계약의 성립)</h3>
            <p>이용자는 스토어상에서 상품을 선택하고 회사가 정한 결제 방법(무통장 입금 등)을 통해 구매를 신청합니다. 회사는 이용자의 구매신청에 대해 입금 확인 후 주문을 확정함으로써 계약이 성립된 것으로 봅니다.</p>

            <h3>제 5 조 (지급방법 및 수령 방식)</h3>
            <p>1. 스토어에서 구매한 재화 또는 용역에 대한 대금지급방법은 무통장 입금을 원칙으로 하며, 안내된 계좌로 주문자명 또는 입금자명과 일치하게 입금하여야 합니다.<br/>
               2. 본 스토어의 상품은 원칙적으로 회사가 지정한 특정 행사(또는 장소)에서 이용자가 직접 현장 수령하는 방식으로 운영됩니다. 상세한 수령 시간 및 장소는 상품 페이지 또는 별도 공지를 통해 안내합니다.<br/>
               3. 향후 회사의 정책에 따라 일부 상품에 한하여 배송(통판) 서비스가 제공될 수 있으며, 이 경우 배송비 및 배송 절차는 해당 상품 판매 시 별도로 고지합니다.</p>

            <h3>제 6 조 (교환, 환불 및 미수령 상품의 처리)</h3>
            <p>1. 본 스토어의 상품은 선입금 후 수량에 맞춰 제작되는 주문 제작 상품의 특성을 가지므로, 선입금 기간 종료 후 이용자의 단순 변심에 의한 교환 및 환불은 불가능합니다.<br/>
               2. 상품의 하자나 오제작의 경우, 현장 수령 당일 혹은 수령 후 7일 이내에 고객센터(디스코드 등)를 통해 교환 또는 환불을 신청할 수 있습니다.<br/>
               3. 이용자가 지정된 행사 날짜에 상품을 수령하지 않은 경우, 회사는 원칙적으로 [예: 행사 종료 후 14일] 동안 상품을 보관합니다. 보관 기간 내에 수령 신청을 하지 않은 상품에 대하서는 환불이 불가하며, 이후 배송을 원할 경우 배송비는 이용자가 전액 부담(착불)합니다.</p>
          </div>
        ) : (
          <div style={textContainerStyle}>
            <h3>1. 개인정보의 수집 및 이용 목적</h3>
            <p>회사는 다음과 같은 목적을 위하여 개인정보를 수집하고 이용합니다.<br/>
               - 주문 확인 및 상품 배송<br/>
               - 서비스 이용에 따른 본인 식별 및 확인<br/>
               - 고객 문의 응대 및 안내 사항 전달</p>

            <h3>2. 수집하는 개인정보의 항목</h3>
            <p>- 필수항목: 이름, 연락처(휴대폰 번호), 이메일 주소, (회원인 경우) 디스코드 식별 정보<br/>
               - 선택항목: 배송지 주소 (필요 시), 주문 메모</p>

            <h3>3. 개인정보의 보유 및 이용기간</h3>
            <p>이용자의 개인정보는 원칙적으로 개인정보의 수집 및 이용목적이 달성되면 지체 없이 파기합니다. 단, 관계법령(전자상거래 등에서의 소비자보호에 관한 법률 등)의 규정에 의하여 보존할 필요가 있는 경우 일정 기간 보관합니다.</p>

            <h3>4. 개인정보의 파기절차 및 방법</h3>
            <p>회사는 수집한 개인정보의 이용 목적이 달성된 후 별도의 DB에 옮겨져 관련 법령에 따라 일정 기간 저장된 후 파기됩니다.</p>

            <h3>5. 이용자의 권리와 그 행사방법</h3>
            <p>이용자는 언제든지 등록되어 있는 자신의 개인정보를 조회하거나 수정할 수 있으며 가입해지(동의철회)를 요청할 수 있습니다.</p>

            <h3>6. 개인정보 보호책임자</h3>
            <p>성명: 하형석<br/>
               이메일: ssjin3000@gmail.com</p>
          </div>
        )}
      </div>
      
      <div style={footerActionStyle}>
        <button onClick={() => window.scrollTo(0, 0)} style={topBtnStyle}>맨 위로</button>
      </div>
    </div>
  );
};

const containerStyle = {
  maxWidth: '900px',
  margin: '60px auto',
  padding: '0 20px',
  fontFamily: "'Pretendard', sans-serif",
  color: '#334155',
};

const headerStyle = {
  textAlign: 'center',
  marginBottom: '50px',
};

const titleStyle = {
  fontSize: '32px',
  fontWeight: '900',
  color: '#0A2540',
  marginBottom: '10px',
};

const subtitleStyle = {
  fontSize: '16px',
  color: '#64748B',
};

const contentBoxStyle = {
  background: '#FFFFFF',
  padding: '40px',
  borderRadius: '24px',
  boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
  border: '1px solid #F1F5F9',
};

const textContainerStyle = {
  lineHeight: '1.8',
  fontSize: '15px',
};

const footerActionStyle = {
  textAlign: 'center',
  marginTop: '40px',
};

const topBtnStyle = {
  padding: '10px 25px',
  background: '#F1F5F9',
  border: 'none',
  borderRadius: '20px',
  fontSize: '14px',
  fontWeight: '700',
  color: '#475569',
  cursor: 'pointer',
};

export default Legal;
