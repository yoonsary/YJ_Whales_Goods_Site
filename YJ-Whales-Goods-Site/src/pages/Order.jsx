import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

function Order({ cart, clearCart, setPage, user, showAlert }) {
  const [formData, setFormData] = useState({
    buyerName: '', // 실명 입력을 위해 비워둠
    email: user ? user.email : '',
    phone: '',
    depositorName: '',
    memo: '',
    pickupEvent: ''
  });

  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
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
      
      if (error) throw error;
      setEvents(data || []);
      if (data && data.length > 0) {
        setFormData(prev => ({ ...prev, pickupEvent: `${data[0].name} (${data[0].date})` }));
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    } finally {
      setLoadingEvents(false);
    }
  };

  const isMobile = windowWidth <= 768;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const calculateTotal = () => {
    return cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      showAlert('장바구니가 비어 있습니다.');
      return;
    }

    if (!formData.pickupEvent) {
      showAlert('수령하실 행사 일정을 선택해 주세요.');
      return;
    }

    const totalAmount = calculateTotal();
    const itemsSummary = cart.map(item => item.product.name).join(', ');
    const finalDepositor = formData.depositorName.trim() || formData.buyerName;
    
    // 주문 번호 생성 (ORD + 날짜 + 랜덤4자리)
    const orderNo = `ORD-${new Date().toISOString().slice(2,10).replace(/-/g,'')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const orderData = {
      order_no: orderNo,
      user_email: formData.email,
      buyer_name: formData.buyerName,
      phone: formData.phone,
      depositor_name: finalDepositor,
      items_summary: itemsSummary,
      pickup_event: formData.pickupEvent,
      order_items: cart.map(item => ({ 
        id: item.product.id, 
        name: item.product.name, 
        quantity: item.quantity,
        price: item.product.price,
        img: item.product.img
      })),
      total_amount: totalAmount,
      memo: formData.memo,
      status: 'pending',
      is_member: !!user,
      discord_id: user ? user.id : null,
      discord_username: user ? (user.user_metadata?.full_name || user.user_metadata?.custom_claims?.global_name) : null
    };

    try {
      const { error } = await supabase
        .from('orders')
        .insert([orderData]);

      if (error) throw error;

      // 재고 차감 및 자동 품절 처리
      for (const item of cart) {
        try {
          // 최신 재고 정보를 가져옴
          const { data: currentProduct, error: fetchError } = await supabase
            .from('products')
            .select('inventory, status')
            .eq('id', item.product.id)
            .single();
          
          if (fetchError) throw fetchError;

          const currentInventory = currentProduct.inventory || 0;
          const newInventory = Math.max(0, currentInventory - item.quantity);
          
          // 재고가 0이 되면 자동으로 품절 상태로 변경 (on_sale인 경우에만 sold_out으로)
          const updateData = { inventory: newInventory };
          if (newInventory === 0 && currentProduct.status === 'on_sale') {
            updateData.status = 'sold_out';
          }

          const { error: updateError } = await supabase
            .from('products')
            .update(updateData)
            .eq('id', item.product.id);

          if (updateError) throw updateError;
        } catch (err) {
          console.error(`상품(${item.product.name}) 재고 업데이트 실패:`, err);
          // 재고 업데이트 실패가 주문 완료를 막지는 않도록 함 (로그만 기록)
        }
      }

      showAlert(`🎉 주문이 접수되었습니다!\n주문번호: ${orderNo}\n\n안내된 계좌로 입금해 주시면 확인 후 처리가 진행됩니다.`, '주문 완료');
      clearCart();
      setPage('inquiry');
    } catch (error) {
      console.error("Error submitting order:", error);
      showAlert('주문 제출에 실패했습니다.', '오류');
    }
  };

  return (
    <div style={{...pageWrapperStyle, margin: isMobile ? '20px auto' : '40px auto'}}>
      <div style={{...splitLayoutContainerStyle, gridTemplateColumns: isMobile ? '1fr' : '1fr 1.2fr', gap: isMobile ? '20px' : '40px'}}>
        
        {/* 왼쪽: 주문 상품 요약 */}
        <div style={{...leftSectionStyle, padding: isMobile ? '20px' : '30px'}}>
          <h3 style={{...sectionTitleStyle, fontSize: isMobile ? '18px' : '20px'}}>주문 상품 정보</h3>
          <div style={cartListStyle}>
            {cart.map((item, idx) => (
              <div key={idx} style={cartItemRowStyle}>
                <img src={item.product.img} alt={item.product.name} style={itemThumbStyle} />
                <div style={{ flex: 1 }}>
                  <div style={{...itemNameStyle, fontSize: isMobile ? '13px' : '14px'}}>{item.product.name}</div>
                  <div style={itemQtyStyle}>수량: {item.quantity}개</div>
                </div>
                <div style={{...itemPriceStyle, fontSize: isMobile ? '14px' : '16px'}}>{(item.product.price * item.quantity).toLocaleString()}원</div>
              </div>
            ))}
          </div>
          <div style={{...totalAmountBoxStyle, fontSize: isMobile ? '16px' : '18px'}}>
            <span>총 결제 금액</span>
            <span style={{...totalPriceTextStyle, fontSize: isMobile ? '20px' : '24px'}}>{calculateTotal().toLocaleString()}원</span>
          </div>

          <div style={{...paymentGuideStyle, padding: isMobile ? '15px' : '20px'}}>
            <h4 style={{ margin: '0 0 10px 0', color: '#0A2540', fontSize: isMobile ? '15px' : '16px' }}>입금 계좌 안내</h4>
            <div style={{...accountInfoStyle, fontSize: isMobile ? '13px' : '15px'}}>
              <strong>토스뱅크 1002-5211-4045</strong><br/>
              <span>예금주: 하형석 (모임통장)</span>
            </div>
            <p style={{ fontSize: '11px', color: '#64748B', marginTop: '10px' }}>
              * 반드시 입금자명을 정확히 기재해 주세요.<br/>
              * 주문 후 24시간 이내 미입금 시 자동 취소될 수 있습니다.
            </p>
          </div>
        </div>

        {/* 오른쪽: 주문자 정보 입력 */}
        <div style={{...rightSectionStyle, padding: isMobile ? '20px' : '30px'}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isMobile ? '20px' : '30px' }}>
            <h3 style={{ ...sectionTitleStyle, margin: 0, fontSize: isMobile ? '18px' : '20px' }}>주문자 정보 입력</h3>
            <div style={orderTypeBadgeStyle(user)}>
              {user ? '회원' : '비회원'}
            </div>
          </div>

          <form onSubmit={handleSubmit} style={formStyle}>
            <div style={{...formRowStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '20px' : '15px'}}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>주문자 성함 (실명)</label>
                <input type="text" name="buyerName" value={formData.buyerName} onChange={handleChange} required style={inputStyle} placeholder="성함을 입력하세요" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>입금자 성함</label>
                <input type="text" name="depositorName" value={formData.depositorName} onChange={handleChange} style={inputStyle} placeholder="미입력 시 동일" />
              </div>
            </div>

            <div style={formGroupStyle}>
              <label style={labelStyle}>이메일 주소</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} required style={inputStyle} placeholder="연락 가능한 이메일" />
            </div>

            <div style={formGroupStyle}>
              <label style={labelStyle}>연락처</label>
              <input type="text" name="phone" value={formData.phone} onChange={handleChange} required style={inputStyle} placeholder="010-0000-0000" />
            </div>

            <div style={formGroupStyle}>
              <label style={labelStyle}>수령하실 행사 일정 선택</label>
              {loadingEvents ? (
                <p style={{ fontSize: '13px', color: '#64748B' }}>일정을 불러오는 중...</p>
              ) : events.length > 0 ? (
                <select 
                  name="pickupEvent" 
                  value={formData.pickupEvent} 
                  onChange={handleChange} 
                  required 
                  style={inputStyle}
                >
                  <option value="" disabled>수령하실 행사를 선택해 주세요</option>
                  {events.map(event => (
                    <option key={event.id} value={`${event.name} (${event.date})`}>
                      {event.name} ({event.date}) {event.location ? `- ${event.location}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p style={{ fontSize: '13px', color: '#EF4444' }}>현재 선택 가능한 행사 일정이 없습니다. 관리자에게 문의해 주세요.</p>
              )}
            </div>

            <div style={formGroupStyle}>
              <label style={labelStyle}>기타 요청사항</label>
              <textarea name="memo" value={formData.memo} onChange={handleChange} style={{...inputStyle, height: '80px', resize: 'none'}} placeholder="메모가 필요하시면 적어주세요" />
            </div>

            <button type="submit" style={{...submitBtnStyle, padding: isMobile ? '15px' : '18px', fontSize: isMobile ? '16px' : '18px'}}>
              주문서 제출하기
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const pageWrapperStyle = {
  maxWidth: '1200px',
  margin: '40px auto',
  padding: '0 20px',
};

const splitLayoutContainerStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1.2fr',
  gap: '40px',
  alignItems: 'start',
};

const leftSectionStyle = {
  background: '#F8FAFC',
  padding: '30px',
  borderRadius: '20px',
  border: '1px solid #E2E8F0',
};

const rightSectionStyle = {
  background: '#FFFFFF',
  padding: '30px',
  borderRadius: '20px',
  boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
  border: '1px solid #F1F5F9',
};

const sectionTitleStyle = {
  fontSize: '20px',
  fontWeight: '800',
  color: '#1E293B',
  marginBottom: '25px',
};

const cartListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '15px',
  marginBottom: '25px',
};

const cartItemRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '15px',
  paddingBottom: '15px',
  borderBottom: '1px solid #E2E8F0',
};

const itemThumbStyle = {
  width: '50px',
  height: '50px',
  borderRadius: '8px',
  objectFit: 'contain',
  background: '#fff',
};

const itemNameStyle = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#334155',
};

const itemQtyStyle = {
  fontSize: '12px',
  color: '#64748B',
};

const itemPriceStyle = {
  fontWeight: '700',
  color: '#0A2540',
};

const totalAmountBoxStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '20px 0',
  borderTop: '2px solid #0A2540',
  fontSize: '18px',
  fontWeight: '800',
};

const totalPriceTextStyle = {
  fontSize: '24px',
  color: '#007BFF',
};

const paymentGuideStyle = {
  marginTop: '20px',
  padding: '20px',
  background: '#fff',
  borderRadius: '12px',
  border: '1px solid #CBD5E1',
};

const accountInfoStyle = {
  padding: '12px',
  background: '#F1F5F9',
  borderRadius: '8px',
  fontSize: '15px',
  lineHeight: '1.6',
};

const formStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
};

const formRowStyle = {
  display: 'flex',
  gap: '15px',
};

const formGroupStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};

const labelStyle = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#475569',
};

const inputStyle = {
  width: '100%',
  padding: '12px 16px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '15px',
  boxSizing: 'border-box',
};

const submitBtnStyle = {
  padding: '18px',
  fontSize: '18px',
  fontWeight: '900',
  background: '#0A2540',
  color: 'white',
  border: 'none',
  borderRadius: '12px',
  cursor: 'pointer',
  marginTop: '10px',
};

const orderTypeBadgeStyle = (user) => ({
  padding: '4px 10px',
  borderRadius: '20px',
  fontSize: '11px',
  fontWeight: '800',
  background: user ? '#EEF2FF' : '#F1F5F9',
  color: user ? '#4F46E5' : '#475569',
  border: `1px solid ${user ? '#C7D2FE' : '#E2E8F0'}`,
});

export default Order;
