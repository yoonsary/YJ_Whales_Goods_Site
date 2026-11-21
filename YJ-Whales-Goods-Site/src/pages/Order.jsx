import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

function Order({ cart, clearCart, setPage, user, showAlert }) {
  // 주문 방식: 'delivery' (통판) | 'pickup' (현장수령)
  const [orderType, setOrderType] = useState('delivery');

  const [formData, setFormData] = useState({
    buyerName: '', // 주문자 성함 (실명)
    email: user ? user.email : '',
    phone: '',
    depositorName: '',
    memo: '',
    pickupEvent: '',
    
    // 통판(배송) 관련 필드
    recipientName: '', // 받는 사람 이름 (주문자와 다를 수 있음)
    recipientPhone: '', // 받는 사람 연락처 (주문자와 다를 수 있음)
    postalCode: '', // 우편번호
    address: '', // 기본 주소
    addressDetail: '', // 상세 주소
    deliveryMemo: '' // 배송 요청사항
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
    const { name, value } = e.target;
    const formattedValue = ['phone', 'recipientPhone'].includes(name)
      ? formatPhoneNumber(value)
      : value;
    setFormData(prev => ({ ...prev, [name]: formattedValue }));
  };

  const formatPhoneNumber = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.startsWith('02')) {
      if (digits.length <= 2) return digits;
      if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
      return `${digits.slice(0, 2)}-${digits.slice(2, digits.length - 4)}-${digits.slice(-4)}`;
    }
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, digits.length - 4)}-${digits.slice(-4)}`;
  };

  // 주문자와 동일 버튼 핸들러 (받는 사람 이름 및 연락처 복사)
  const handleCopyBuyerInfo = () => {
    if (!formData.buyerName.trim() && !formData.phone.trim()) {
      showAlert('주문자 성함과 연락처를 먼저 입력해 주세요.');
      return;
    }
    setFormData(prev => ({
      ...prev,
      recipientName: prev.buyerName.trim() ? prev.buyerName : prev.recipientName,
      recipientPhone: prev.phone.trim() ? prev.phone : prev.recipientPhone
    }));
  };

  // Daum(카카오) 우편번호 검색 서비스 실행
  const handleSearchAddress = () => {
    const openPostcode = () => {
      new window.daum.Postcode({
        oncomplete: (data) => {
          let fullAddress = data.roadAddress || data.jibunAddress;
          let extraAddress = '';

          if (data.bname !== '' && /[동|로|가]$/g.test(data.bname)) {
            extraAddress += data.bname;
          }
          if (data.buildingName !== '' && data.apartment === 'Y') {
            extraAddress += (extraAddress !== '' ? ', ' + data.buildingName : data.buildingName);
          }
          if (extraAddress !== '') {
            fullAddress += ` (${extraAddress})`;
          }

          setFormData(prev => ({
            ...prev,
            postalCode: data.zonecode,
            address: fullAddress
          }));

          // 상세 주소 입력창으로 포커스
          setTimeout(() => {
            const detailInput = document.getElementById('addressDetailInput');
            if (detailInput) detailInput.focus();
          }, 100);
        }
      }).open();
    };

    if (window.daum && window.daum.Postcode) {
      openPostcode();
    } else {
      // 스크립트 동적 로드 fallback
      const script = document.createElement('script');
      script.src = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
      script.onload = () => openPostcode();
      script.onerror = () => showAlert('우편번호 서비스를 불러올 수 없습니다. 우편번호와 주소를 직접 입력해 주세요.');
      document.head.appendChild(script);
    }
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

    // 주문 방식별 유효성 검사
    if (orderType === 'pickup') {
      if (!formData.pickupEvent) {
        showAlert('수령하실 행사 일정을 선택해 주세요.');
        return;
      }
    } else {
      // 통판 유효성 검사
      if (!formData.recipientName.trim()) {
        showAlert('받는 분의 성함을 입력해 주세요.');
        return;
      }
      if (!formData.recipientPhone.trim()) {
        showAlert('받는 분의 연락처를 입력해 주세요.');
        return;
      }
      if (!formData.postalCode.trim() || !formData.address.trim()) {
        showAlert('우편번호 및 기본 주소를 입력해 주세요.');
        return;
      }
      if (!formData.addressDetail.trim()) {
        showAlert('상세 주소(동, 호수 등)를 입력해 주세요.');
        return;
      }
    }

    const subtotal = calculateTotal();
    const deliveryFee = orderType === 'delivery' && subtotal < 50000 ? 3500 : 0;
    const totalAmount = subtotal + deliveryFee;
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
      pickup_event: orderType === 'delivery' ? '통판 (택배 배송)' : formData.pickupEvent,
      order_type: orderType, // 'delivery' or 'pickup'
      recipient_name: orderType === 'delivery' ? formData.recipientName.trim() : formData.buyerName,
      recipient_phone: orderType === 'delivery' ? formData.recipientPhone.trim() : formData.phone,
      postal_code: orderType === 'delivery' ? formData.postalCode.trim() : null,
      address: orderType === 'delivery' ? formData.address.trim() : null,
      address_detail: orderType === 'delivery' ? formData.addressDetail.trim() : null,
      delivery_memo: orderType === 'delivery' ? (formData.deliveryMemo || '') : null,
      order_items: cart.map(item => ({ 
        id: item.product.id, 
        name: item.product.name, 
        quantity: item.quantity,
        price: item.product.price,
        img: item.product.img
      })),
      delivery_fee: deliveryFee,
      total_amount: totalAmount,
      memo: formData.memo,
      status: 'pending',
      is_member: !!user,
      discord_id: user ? user.id : null,
      discord_username: user ? (user.user_metadata?.full_name || user.user_metadata?.custom_claims?.global_name) : null
    };

    try {
      // 1차 시도: 통판 전용 컬럼 포함하여 insert
      const { error } = await supabase
        .from('orders')
        .insert([orderData]);

      if (error) {
        // 데이터베이스에 신규 컬럼이 아직 없는 경우 (오류 코드 42703 또는 PGRST204)
        if (error.code === '42703' || error.message?.includes('does not exist')) {
          console.warn('DB에 통판 전용 컬럼이 없어 호환성 모드로 주문을 저장합니다.');
          
          let deliveryInfoText = '';
          if (orderType === 'delivery') {
            deliveryInfoText = `\n[📦 통판 배송 정보]\n- 받는사람: ${formData.recipientName}\n- 연락처: ${formData.recipientPhone}\n- 주소: [${formData.postalCode}] ${formData.address} ${formData.addressDetail}${formData.deliveryMemo ? `\n- 배송요청: ${formData.deliveryMemo}` : ''}`;
          }

          const fallbackMemo = (formData.memo ? `${formData.memo}\n` : '') + deliveryInfoText;

          const fallbackOrderData = {
            order_no: orderNo,
            user_email: formData.email,
            buyer_name: formData.buyerName,
            phone: formData.phone,
            depositor_name: finalDepositor,
            items_summary: itemsSummary,
            pickup_event: orderType === 'delivery' ? '통판 (택배 배송)' : formData.pickupEvent,
            order_items: orderData.order_items,
      total_amount: totalAmount,
            memo: fallbackMemo.trim(),
            status: 'pending',
            is_member: !!user,
            discord_id: user ? user.id : null,
            discord_username: user ? (user.user_metadata?.full_name || user.user_metadata?.custom_claims?.global_name) : null
          };

          const { error: fallbackError } = await supabase
            .from('orders')
            .insert([fallbackOrderData]);

          if (fallbackError) throw fallbackError;
        } else {
          throw error;
        }
      }

      // 재고 차감 및 자동 품절 처리
      for (const item of cart) {
        try {
          const { data: currentProduct, error: fetchError } = await supabase
            .from('products')
            .select('inventory, status')
            .eq('id', item.product.id)
            .single();
          
          if (fetchError) throw fetchError;

          const currentInventory = currentProduct.inventory || 0;
          const newInventory = Math.max(0, currentInventory - item.quantity);
          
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
        }
      }

      showAlert(
        ` ${orderType === 'delivery' ? '통판' : '현장수령'} 주문이 접수되었습니다!\n` +
        `주문번호: ${orderNo}\n\n안내된 계좌로 입금해 주시면 확인 후 처리가 진행됩니다.`,
        '주문 완료'
      );
      clearCart();
      setPage('inquiry');
    } catch (error) {
      console.error("Error submitting order:", error);
      showAlert('주문 제출에 실패했습니다. 다시 시도해 주세요.', '오류');
    }
  };

  return (
    <div style={{...pageWrapperStyle, margin: isMobile ? '20px auto' : '40px auto'}}>
      <div style={{...splitLayoutContainerStyle, gridTemplateColumns: isMobile ? '1fr' : '1fr 1.25fr', gap: isMobile ? '20px' : '40px'}}>
        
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
          {orderType === 'delivery' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', color: '#475569', fontSize: isMobile ? '14px' : '15px' }}>
              <span>배송비</span>
              <span>{calculateTotal() >= 50000 ? '+0원 (5만원 이상 구매 배송비 무료)' : '+3,500원'}</span>
            </div>
          )}
          <div style={{...totalAmountBoxStyle, fontSize: isMobile ? '16px' : '18px'}}>
            <span>총 결제 금액</span>
            <span style={{...totalPriceTextStyle, fontSize: isMobile ? '20px' : '24px'}}>{(calculateTotal() + (orderType === 'delivery' && calculateTotal() < 50000 ? 3500 : 0)).toLocaleString()}원</span>
          </div>

          <div style={{...paymentGuideStyle, padding: isMobile ? '15px' : '20px'}}>
            <h4 style={{ margin: '0 0 10px 0', color: '#0A2540', fontSize: isMobile ? '15px' : '16px' }}>입금 계좌 안내</h4>
            <div style={{...accountInfoStyle, fontSize: isMobile ? '13px' : '15px'}}>
              <strong>토스뱅크 1002-5211-4045</strong><br/>
              <span>예금주: 하형석 (모임통장)</span>
            </div>
            <p style={{ fontSize: '11px', color: '#64748B', marginTop: '10px', lineHeight: '1.5' }}>
              * 반드시 입금자명을 정확히 기재해 주세요.<br/>
              * 주문 후 24시간 이내 미입금 시 자동 취소될 수 있습니다.<br/>
              {orderType === 'delivery' && (
                <span style={{ color: '#2563EB', fontWeight: 'bold' }}>* 통판 주문은 입금 확인 후 순차 배송됩니다.</span>
              )}
            </p>
          </div>
        </div>

        {/* 오른쪽: 주문 방식 선택 & 정보 입력 */}
        <div style={{...rightSectionStyle, padding: isMobile ? '20px' : '30px'}}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ ...sectionTitleStyle, margin: 0, fontSize: isMobile ? '18px' : '20px' }}>주문서 작성</h3>
            <div style={orderTypeBadgeStyle(user)}>
              {user ? '회원' : '비회원'}
            </div>
          </div>

          {/* 1. 주문 방식 선택 (통판 vs 현장수령) */}
          <div style={orderTypeSelectorWrapperStyle}>
            <label style={{ ...labelStyle, marginBottom: '10px', display: 'block' }}>수령 방식 선택</label>
            <div style={orderTypeBtnGroupStyle}>
              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                style={{
                  ...orderTypeOptionBtnStyle,
                  borderColor: orderType === 'delivery' ? '#007BFF' : '#CBD5E1',
                  background: orderType === 'delivery' ? '#EFF6FF' : '#FFFFFF',
                  color: orderType === 'delivery' ? '#1D4ED8' : '#64748B',
                  fontWeight: orderType === 'delivery' ? '800' : '600'
                }}
              >
                <span style={{ fontSize: '18px' }}></span>
                <span>통판 (택배 배송)</span>
              </button>
              <button
                type="button"
                onClick={() => setOrderType('pickup')}
                style={{
                  ...orderTypeOptionBtnStyle,
                  borderColor: orderType === 'pickup' ? '#007BFF' : '#CBD5E1',
                  background: orderType === 'pickup' ? '#EFF6FF' : '#FFFFFF',
                  color: orderType === 'pickup' ? '#1D4ED8' : '#64748B',
                  fontWeight: orderType === 'pickup' ? '800' : '600'
                }}
              >
                <span style={{ fontSize: '18px' }}></span>
                <span>현장 수령 (행사 부스)</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={formStyle}>
            {/* 주문자 정보 섹션 */}
            <div style={formSubSectionHeaderStyle}>
              <span style={formSubSectionTitleStyle}> 주문자 정보</span>
            </div>

            <div style={{...formRowStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '15px' : '15px'}}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>주문자 성함 (실명) <span style={requiredMarkStyle}>*</span></label>
                <input 
                  type="text" 
                  name="buyerName" 
                  value={formData.buyerName} 
                  onChange={handleChange} 
                  required 
                  style={inputStyle} 
                  placeholder="주문자 실명" 
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>입금자 성함</label>
                <input 
                  type="text" 
                  name="depositorName" 
                  value={formData.depositorName} 
                  onChange={handleChange} 
                  style={inputStyle} 
                  placeholder="미입력 시 주문자명과 동일" 
                />
              </div>
            </div>

            <div style={{...formRowStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '15px' : '15px'}}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>주문자 연락처 <span style={requiredMarkStyle}>*</span></label>
                <input 
                  type="text" 
                  name="phone" 
                  value={formData.phone} 
                  onChange={handleChange} 
                  required 
                  style={inputStyle} 
                  placeholder="010-0000-0000" 
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>이메일 주소 <span style={requiredMarkStyle}>*</span></label>
                <input 
                  type="email" 
                  name="email" 
                  value={formData.email} 
                  onChange={handleChange} 
                  required 
                  style={inputStyle} 
                  placeholder="order@example.com" 
                />
              </div>
            </div>

            {/* 통판(배송)인 경우: 배송지 정보 입력 필드 */}
            {orderType === 'delivery' && (
              <div style={deliverySectionBoxStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={formSubSectionHeaderStyle}>
                    <span style={formSubSectionTitleStyle}> 배송지 정보</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyBuyerInfo}
                    style={copyBuyerBtnStyle}
                    title="주문자 이름과 연락처를 배송지로 복사합니다"
                  >
                     주문자와 동일
                  </button>
                </div>

                <div style={{...formRowStyle, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? '15px' : '15px'}}>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>받는 분 성함 <span style={requiredMarkStyle}>*</span></label>
                    <input 
                      type="text" 
                      name="recipientName" 
                      value={formData.recipientName} 
                      onChange={handleChange} 
                      required 
                      style={inputStyle} 
                      placeholder="수령인 이름 (주문자와 다를 수 있음)" 
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={labelStyle}>받는 분 연락처 <span style={requiredMarkStyle}>*</span></label>
                    <input 
                      type="text" 
                      name="recipientPhone" 
                      value={formData.recipientPhone} 
                      onChange={handleChange} 
                      required 
                      style={inputStyle} 
                      placeholder="010-0000-0000" 
                    />
                  </div>
                </div>

                {/* 우편번호 입력 및 검색 */}
                <div style={{ marginTop: '15px' }}>
                  <label style={labelStyle}>우편번호 <span style={requiredMarkStyle}>*</span></label>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <input 
                      type="text" 
                      name="postalCode" 
                      value={formData.postalCode} 
                      onChange={handleChange} 
                      required 
                      style={{ ...inputStyle, width: '140px' }} 
                      placeholder="우편번호" 
                    />
                    <button 
                      type="button" 
                      onClick={handleSearchAddress}
                      style={addressSearchBtnStyle}
                    >
                       우편번호 찾기
                    </button>
                  </div>
                </div>

                {/* 기본 주소 */}
                <div style={{ marginTop: '12px' }}>
                  <label style={labelStyle}>기본 주소 <span style={requiredMarkStyle}>*</span></label>
                  <input 
                    type="text" 
                    name="address" 
                    value={formData.address} 
                    onChange={handleChange} 
                    required 
                    style={{ ...inputStyle, marginTop: '6px' }} 
                    placeholder="우편번호 검색을 이용하시거나 주소를 입력하세요" 
                  />
                </div>

                {/* 상세 주소 */}
                <div style={{ marginTop: '12px' }}>
                  <label style={labelStyle}>상세 주소 <span style={requiredMarkStyle}>*</span></label>
                  <input 
                    type="text" 
                    id="addressDetailInput"
                    name="addressDetail" 
                    value={formData.addressDetail} 
                    onChange={handleChange} 
                    required 
                    style={{ ...inputStyle, marginTop: '6px' }} 
                    placeholder="동/호수, 건물명 등 상세 주소 입력" 
                  />
                </div>

                {/* 배송 요청사항 */}
                <div style={{ marginTop: '12px' }}>
                  <label style={labelStyle}>배송 요청사항</label>
                  <input 
                    type="text" 
                    name="deliveryMemo" 
                    value={formData.deliveryMemo} 
                    onChange={handleChange} 
                    style={{ ...inputStyle, marginTop: '6px' }} 
                    placeholder="예: 부재 시 문 앞에 놓아주세요" 
                  />
                </div>
              </div>
            )}

            {/* 현장 수령인 경우: 행사 선택 */}
            {orderType === 'pickup' && (
              <div style={pickupSectionBoxStyle}>
                <div style={formSubSectionHeaderStyle}>
                  <span style={formSubSectionTitleStyle}> 현장 수령 행사 선택</span>
                </div>
                <div style={{ marginTop: '10px' }}>
                  <label style={labelStyle}>수령하실 행사 일정 <span style={requiredMarkStyle}>*</span></label>
                  {loadingEvents ? (
                    <p style={{ fontSize: '13px', color: '#64748B' }}>일정을 불러오는 중...</p>
                  ) : events.length > 0 ? (
                    <select 
                      name="pickupEvent" 
                      value={formData.pickupEvent} 
                      onChange={handleChange} 
                      required 
                      style={{ ...inputStyle, marginTop: '6px' }}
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
              </div>
            )}

            {/* 기타 요청사항 */}
            <div style={formGroupStyle}>
              <label style={labelStyle}>기타 요청사항</label>
              <textarea 
                name="memo" 
                value={formData.memo} 
                onChange={handleChange} 
                style={{...inputStyle, height: '80px', resize: 'none'}} 
                placeholder="관리자에게 전달할 메모가 필요하시면 적어주세요" 
              />
            </div>

            <button type="submit" style={{...submitBtnStyle, padding: isMobile ? '15px' : '18px', fontSize: isMobile ? '16px' : '18px'}}>
              {orderType === 'delivery' ? ' 통판 주문서 제출하기' : ' 현장수령 예약 제출하기'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// 스타일 오브젝트
const pageWrapperStyle = {
  maxWidth: '1200px',
  margin: '40px auto',
  padding: '0 20px',
};

const splitLayoutContainerStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1.25fr',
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
  marginBottom: '20px',
};

const orderTypeSelectorWrapperStyle = {
  marginBottom: '25px',
  padding: '16px',
  background: '#F8FAFC',
  borderRadius: '12px',
  border: '1px solid #E2E8F0',
};

const orderTypeBtnGroupStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '12px',
};

const orderTypeOptionBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '14px',
  borderRadius: '10px',
  border: '2px solid #CBD5E1',
  cursor: 'pointer',
  fontSize: '15px',
  transition: 'all 0.2s ease',
};

const formSubSectionHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
};

const formSubSectionTitleStyle = {
  fontSize: '15px',
  fontWeight: '800',
  color: '#0A2540',
};

const requiredMarkStyle = {
  color: '#EF4444',
  fontWeight: 'bold',
};

const deliverySectionBoxStyle = {
  background: '#F0F9FF',
  padding: '20px',
  borderRadius: '14px',
  border: '1px solid #BAE6FD',
};

const pickupSectionBoxStyle = {
  background: '#F8FAFC',
  padding: '20px',
  borderRadius: '14px',
  border: '1px solid #E2E8F0',
};

const copyBuyerBtnStyle = {
  background: '#FFFFFF',
  color: '#0284C7',
  border: '1px solid #0284C7',
  padding: '6px 12px',
  borderRadius: '6px',
  fontSize: '12px',
  fontWeight: '700',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
};

const addressSearchBtnStyle = {
  background: '#0A2540',
  color: '#FFFFFF',
  border: 'none',
  padding: '0 16px',
  borderRadius: '8px',
  fontSize: '13px',
  fontWeight: '700',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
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
  fontSize: '13px',
  fontWeight: '700',
  color: '#475569',
};

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '14px',
  boxSizing: 'border-box',
  background: '#FFFFFF',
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
  boxShadow: '0 4px 14px rgba(10, 37, 64, 0.2)',
  transition: 'background 0.2s ease',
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
