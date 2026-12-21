import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';

const ITEMS_PER_PAGE = 10;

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

const statusContainerStyle = {
  display: 'inline-block',
};

function Inquiry({ user, showAlert }) {
  const [guestInfo, setGuestInfo] = useState({ name: '', phone: '' });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasSearched, setHasSearched] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  
  const resultsRef = useRef(null);

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth <= 768;
  const isUltraSmall = windowWidth <= 350;

  useEffect(() => {
    if (user) {
      fetchMemberOrders();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchMemberOrders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_email', user.email)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error("Error fetching member orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestInquiry = async (e) => {
    e.preventDefault();
    setLoading(true);
    setHasSearched(true);
    setCurrentPage(1);
    try {
      const { data, error } = await supabase.rpc('lookup_guest_orders', {
        p_name: guestInfo.name.trim(),
        p_phone: guestInfo.phone.trim()
      });

      if (error) throw error;
      setOrders(data || []);
      
      // 결과 섹션으로 자동 스크롤
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (error) {
      console.error("Error fetching guest orders:", error);
      showAlert('주문 내역을 가져오는데 실패했습니다.', '오류');
    } finally {
      setLoading(false);
    }
  };

  const toggleOrder = (orderId) => {
    setExpandedOrderId(expandedOrderId === orderId ? null : orderId);
  };

  const handleDeleteOrder = async (order) => {
    if (!user || order.status !== 'cancelled') return;
    if (!window.confirm('취소된 주문 내역을 삭제할까요? 삭제 후에는 복구할 수 없습니다.')) return;

    try {
      const { data, error } = await supabase
        .from('orders')
        .delete()
        .eq('id', order.id)
        .eq('discord_id', user.id)
        .eq('status', 'cancelled')
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        showAlert('주문을 삭제할 수 없습니다. 데이터베이스의 삭제 권한을 확인해 주세요.', '오류');
        return;
      }

      setOrders(prev => prev.filter(item => item.id !== order.id));
      setExpandedOrderId(null);
      showAlert('주문 내역을 삭제했습니다.');
    } catch (error) {
      console.error('Error deleting order:', error);
      showAlert('주문 내역 삭제에 실패했습니다.', '오류');
    }
  };

  const isDeliveryOrder = (order) => {
    return order.order_type === 'delivery' || 
           (order.pickup_event && order.pickup_event.includes('통판')) ||
           (order.memo && order.memo.includes('[통판')) ||
           !!order.address;
  };

  const getDeliveryDetails = (order) => {
    if (order.address) {
      return {
        recipientName: order.recipient_name || order.buyer_name,
        recipientPhone: order.recipient_phone || order.phone,
        postalCode: order.postal_code || '',
        address: order.address,
        addressDetail: order.address_detail || '',
        deliveryMemo: order.delivery_memo || ''
      };
    }
    // Fallback: memo에서 추출
    if (order.memo && order.memo.includes('[📦 통판 배송 정보]')) {
      const memoText = order.memo;
      const nameMatch = memoText.match(/받는사람:\s*([^\n]+)/);
      const phoneMatch = memoText.match(/연락처:\s*([^\n]+)/);
      const addrMatch = memoText.match(/주소:\s*(?:\[([^\]]*)\])?\s*([^\n]+)/);
      const reqMatch = memoText.match(/배송요청:\s*([^\n]+)/);
      return {
        recipientName: nameMatch ? nameMatch[1].trim() : order.buyer_name,
        recipientPhone: phoneMatch ? phoneMatch[1].trim() : order.phone,
        postalCode: addrMatch && addrMatch[1] ? addrMatch[1].trim() : '',
        address: addrMatch && addrMatch[2] ? addrMatch[2].trim() : '',
        addressDetail: '',
        deliveryMemo: reqMatch ? reqMatch[1].trim() : ''
      };
    }
    return null;
  };

  const getSimplifiedSummary = (order) => {
    let items = order.order_items;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = null; }
    }

    if (Array.isArray(items) && items.length > 0) {
      const firstItem = items[0].name;
      if (items.length === 1) return firstItem;
      return `${firstItem} 외 ${items.length - 1}건`;
    }
    
    const summary = order.items_summary || '';
    const parts = summary.split(',').filter(p => p.trim() !== '');
    if (parts.length === 0) return '상품 정보 없음';
    const firstPartMatch = parts[0].match(/^(.*?)\(\d+\)$/) || [null, parts[0]];
    const firstItemName = firstPartMatch[1].trim();
    if (parts.length > 1) return `${firstItemName} 외 ${parts.length - 1}건`;
    return firstItemName;
  };

  const renderDetailItems = (order) => {
    let items = order.order_items;
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = null; }
    }

    if (Array.isArray(items) && items.length > 0) {
      return items.map((item, idx) => (
        <div key={idx} style={expandedItemRowStyle}>
          <div style={expandedItemThumbWrapperStyle}>
            {item.img ? (
              <img src={item.img} alt={item.name} style={expandedItemThumbStyle} />
            ) : (
              <div style={{ ...expandedItemThumbStyle, background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#94A3B8' }}>No Image</div>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <div style={expandedItemNameStyle}>{item.name}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '4px' }}>
              <div style={{ fontSize: '12px', color: '#64748B' }}>
                {item.price ? (
                  <>
                    <span style={{ fontWeight: '600' }}>{item.price.toLocaleString()}원</span>
                    <span style={{ margin: '0 5px' }}>x</span>
                    <span style={{ fontWeight: '600' }}>{item.quantity}개</span>
                  </>
                ) : (
                  <span>수량: {item.quantity}개</span>
                )}
              </div>
              {item.price && (
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0A2540' }}>
                  {(item.price * item.quantity).toLocaleString()}원
                </div>
              )}
            </div>
          </div>
        </div>
      ));
    }

    const summary = order.items_summary || '';
    const parts = summary.split(',').filter(p => p.trim() !== '');
    return parts.map((part, idx) => {
      const match = part.match(/^(.*?)\((\d+)\)$/) || [null, part, '1'];
      const name = match[1].trim();
      const qty = match[2];
      return (
        <div key={idx} style={expandedItemRowStyle}>
          <div style={expandedItemThumbWrapperStyle}>
            <div style={{ ...expandedItemThumbStyle, background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#94A3B8' }}>No Image</div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={expandedItemNameStyle}>{name}</div>
            <div style={expandedItemQtyStyle}>수량: {qty}개</div>
          </div>
        </div>
      );
    });
  };

  const paginatedOrders = orders.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const totalPages = Math.ceil(orders.length / ITEMS_PER_PAGE);

  const renderOrderTable = () => {
    if (loading) return <p style={{ textAlign: 'center', padding: '40px' }}>내역을 불러오는 중...</p>;
    if (orders.length === 0) {
      return (
        <div style={{ textAlign: 'center', padding: '60px', color: '#64748B', background: '#F8FAFC', borderRadius: '16px' }}>
          <p style={{ fontSize: '16px', fontWeight: '600' }}>조회된 주문 내역이 없습니다.</p>
          <p style={{ fontSize: '14px', marginTop: '5px' }}>입력하신 정보가 정확한지 확인해 주세요.</p>
        </div>
      );
    }

    if (isMobile) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {paginatedOrders.map(order => {
            const isDelivery = isDeliveryOrder(order);
            const deliveryDetails = isDelivery ? getDeliveryDetails(order) : null;

            return (
              <div key={order.id} style={mobileOrderCardStyle(expandedOrderId === order.id, isUltraSmall)} onClick={() => toggleOrder(order.id)}>
                <div style={mobileCardHeaderStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontWeight: '800',
                      background: isDelivery ? '#EFF6FF' : '#F3E8FF',
                      color: isDelivery ? '#1D4ED8' : '#7E22CE',
                      border: `1px solid ${isDelivery ? '#BFDBFE' : '#E9D5FF'}`
                    }}>
                      {isDelivery ? '📦 통판' : '🎪 현장수령'}
                    </span>
                    <span style={{...orderIdStyle, fontSize: isUltraSmall ? '11px' : '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{order.order_no}</span>
                  </div>
                  <span style={{...statusBadgeStyle(order.status), fontSize: isUltraSmall ? '9px' : '10px', padding: isUltraSmall ? '3px 6px' : '4px 8px', flexShrink: 0, marginLeft: '10px'}}>
                    {order.status === 'pending' ? '확인중' : order.status === 'completed' ? '완료' : '취소'}
                  </span>
                </div>
                <div style={mobileCardBodyStyle}>
                  <div style={{ fontWeight: '700', fontSize: isUltraSmall ? '14px' : '15px', color: '#1E293B', marginBottom: '8px', lineHeight: '1.4' }}>
                    {getSimplifiedSummary(order)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: isUltraSmall ? '11px' : '12px', color: '#94A3B8', whiteSpace: 'nowrap', flexShrink: 0 }}>{new Date(order.created_at).toLocaleDateString()}</span>
                    <span style={{ fontWeight: '900', color: '#0A2540', fontSize: isUltraSmall ? '15px' : '16px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {order.total_amount.toLocaleString()}원
                    </span>
                  </div>
                </div>
                
                {expandedOrderId === order.id && (
                  <div style={{ marginTop: '15px', borderTop: '1px solid #F1F5F9', paddingTop: '15px' }} onClick={(e) => e.stopPropagation()}>
                    <div style={expandedItemListStyle}>
                      {renderDetailItems(order)}
                    </div>
                    
                    <div style={statusInfoBoxStyle(order.status)}>
                      {order.status === 'pending' && (
                        <>
                          <div style={statusInfoTitleStyle}>입금 안내</div>
                          <div style={statusInfoContentStyle}>
                            <strong>토스뱅크 1002-5211-4045</strong><br/>
                            <span>예금주: 하형석 (모임 통장)</span>
                          </div>
                        </>
                      )}
                      {order.status === 'completed' && (
                        <div style={statusInfoContentStyle}>결제가 정상 확인되었습니다. 감사합니다!</div>
                      )}
                      {order.status === 'cancelled' && (
                        <div style={statusInfoContentStyle}><strong>사유:</strong> {order.cancel_reason || '관리자 문의'}</div>
                      )}
                    </div>

                    {isDelivery && deliveryDetails ? (
                      <div style={{ ...statusInfoBoxStyle('pending'), background: '#EFF6FF', border: '1px solid #BFDBFE', marginTop: '10px' }}>
                        <div style={{ ...statusInfoTitleStyle, color: '#1E40AF' }}>🚚 배송지 정보</div>
                        <div style={{ ...statusInfoContentStyle, color: '#1E293B', fontSize: '13px' }}>
                          <div><strong>받는 분:</strong> {deliveryDetails.recipientName} ({deliveryDetails.recipientPhone})</div>
                          <div style={{ marginTop: '4px' }}>
                            <strong>주소:</strong> {deliveryDetails.postalCode ? `[${deliveryDetails.postalCode}] ` : ''}{deliveryDetails.address} {deliveryDetails.addressDetail}
                          </div>
                          {deliveryDetails.deliveryMemo && (
                            <div style={{ marginTop: '4px', color: '#64748B' }}><strong>요청사항:</strong> {deliveryDetails.deliveryMemo}</div>
                          )}
                          <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #BFDBFE' }}>
                            <strong>배송 진행:</strong> {order.shipping_status === 'shipped' ? '배송 시작' : order.shipping_status === 'delivered' ? '배송 완료' : '배송 준비 중'}
                            {order.shipping_carrier && <div><strong>택배사:</strong> {order.shipping_carrier}</div>}
                            {order.tracking_number && <div><strong>운송장 번호:</strong> {order.tracking_number} {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">배송 조회</a>}</div>}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ ...statusInfoBoxStyle('pending'), background: '#F0F9FF', border: '#E0F2FE', marginTop: '10px' }}>
                        <div style={statusInfoTitleStyle}>📍 수령 행사 정보</div>
                        <div style={statusInfoContentStyle}>{order.pickup_event || '미지정 (현장 수령)'}</div>
                      </div>
                    )}

                    {order.memo && !order.memo.includes('[📦 통판 배송 정보]') && (
                      <div style={expandedMemoStyle}>
                        <strong>📝 메모:</strong> {order.memo}
                      </div>
                    )}
                    {user && order.status === 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(order)}
                        style={deleteOrderButtonStyle}
                      >
                        취소된 주문 내역 삭제
                      </button>
                    )}
                  </div>
                )}
                <div style={{ textAlign: 'center', marginTop: '10px', color: '#CBD5E1', fontSize: '12px' }}>
                  {expandedOrderId === order.id ? '▲ 접기' : '▼ 상세 내역 보기'}
                </div>
              </div>
            );
          })}
          {renderPagination()}
        </div>
      );
    }

    return (
      <>
        <div style={{ overflowX: 'hidden', width: '100%', marginBottom: '20px' }}>
          <table style={tableStyle}>
            <thead>
              <tr style={tableHeaderStyle}>
                <th style={{ ...thStyle, width: '90px' }}>구분</th>
                <th style={{ ...thStyle, width: '160px' }}>주문번호</th>
                <th style={thStyle}>상품 정보</th>
                <th style={{ ...thStyle, width: '100px' }}>상태</th>
                <th style={{ ...thStyle, width: '120px' }}>결제금액</th>
              </tr>
            </thead>
            <tbody>
              {paginatedOrders.map(order => {
                const isDelivery = isDeliveryOrder(order);
                const deliveryDetails = isDelivery ? getDeliveryDetails(order) : null;

                return (
                  <React.Fragment key={order.id}>
                    <tr 
                      style={{ 
                        ...tableRowStyle, 
                        cursor: 'pointer', 
                        backgroundColor: expandedOrderId === order.id ? '#F8FAFC' : 'transparent',
                        WebkitTapHighlightColor: 'transparent'
                      }} 
                      onClick={() => toggleOrder(order.id)}
                    >
                      <td style={{ ...tdStyle, textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: '800',
                          background: isDelivery ? '#EFF6FF' : '#F3E8FF',
                          color: isDelivery ? '#1D4ED8' : '#7E22CE',
                          border: `1px solid ${isDelivery ? '#BFDBFE' : '#E9D5FF'}`
                        }}>
                          {isDelivery ? '📦 통판' : '🎪 현장'}
                        </span>
                      </td>
                      <td style={{ ...orderIdStyle, textAlign: 'center', fontSize: '12px' }}>{order.order_no}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: '600', fontSize: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
                          {getSimplifiedSummary(order)}
                          <span style={{ fontSize: '10px', color: '#94A3B8' }}>{expandedOrderId === order.id ? '▲' : '▼'}</span>
                        </div>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>
                        <span style={statusBadgeStyle(order.status)}>
                          {order.status === 'pending' ? '확인중' : order.status === 'completed' ? '완료' : '취소'}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: '800', color: '#0A2540', fontSize: '14px' }}>
                        {order.total_amount.toLocaleString()}원
                      </td>
                    </tr>
                    {expandedOrderId === order.id && (
                      <tr>
                        <td colSpan="5" style={{ padding: '0 10px 20px 10px', borderBottom: '1px solid #F1F5F9', backgroundColor: '#F8FAFC' }}>
                          <div style={expandedContainerStyle}>
                            <div style={expandedHeaderStyle}>
                              <h5 style={expandedTitleStyle}>상세 주문 정보</h5>
                              <span style={{ fontSize: '12px', color: '#94A3B8' }}>주문일: {new Date(order.created_at).toLocaleDateString()}</span>
                            </div>

                            <div style={expandedItemListStyle}>
                              {renderDetailItems(order)}
                            </div>

                            <div style={totalSummaryStyle}>
                              <div style={totalRowStyle}>
                                <span>총 주문 금액</span>
                                <span style={totalPriceStyle}>{order.total_amount.toLocaleString()}원</span>
                              </div>
                            </div>
                            
                            <div style={statusInfoBoxStyle(order.status)}>
                              {order.status === 'pending' && (
                                <>
                                  <div style={statusInfoTitleStyle}>입금 안내</div>
                                  <div style={statusInfoContentStyle}>
                                    <strong>토스뱅크 1002-5211-4045</strong><br/>
                                    <span>예금주: 하형석 (모임 통장)</span><br/>
                                    <span style={{ fontSize: '12px', color: '#92400E', marginTop: '5px', display: 'block' }}>
                                      * 주문자명 또는 입금자명으로 정확히 입금해주세요.
                                    </span>
                                  </div>
                                </>
                              )}
                              {order.status === 'completed' && (
                                <>
                                  <div style={statusInfoTitleStyle}>결제 완료</div>
                                  <div style={statusInfoContentStyle}>
                                    결제가 정상적으로 확인되었습니다.<br/>
                                    멋진 상품으로 곧 찾아뵙겠습니다! 감사합니다.
                                  </div>
                                </>
                              )}
                              {order.status === 'cancelled' && (
                                <>
                                  <div style={statusInfoTitleStyle}>주문 취소 안내</div>
                                  <div style={statusInfoContentStyle}>
                                    본 주문은 취소되었습니다.<br/>
                                    <strong>사유:</strong> {order.cancel_reason || '관리자 문의 요망'}
                                  </div>
                                </>
                              )}
                            </div>

                            {isDelivery && deliveryDetails ? (
                              <div style={{ ...statusInfoBoxStyle('pending'), background: '#EFF6FF', border: '1px solid #BFDBFE', marginTop: '15px' }}>
                                <div style={{ ...statusInfoTitleStyle, color: '#1E40AF' }}>🚚 배송지 정보</div>
                                <div style={{ ...statusInfoContentStyle, color: '#1E293B', fontSize: '13px' }}>
                                  <div><strong>받는 분:</strong> {deliveryDetails.recipientName} ({deliveryDetails.recipientPhone})</div>
                                  <div style={{ marginTop: '4px' }}>
                                    <strong>주소:</strong> {deliveryDetails.postalCode ? `[${deliveryDetails.postalCode}] ` : ''}{deliveryDetails.address} {deliveryDetails.addressDetail}
                                  </div>
                                  {deliveryDetails.deliveryMemo && (
                                    <div style={{ marginTop: '4px', color: '#64748B' }}><strong>요청사항:</strong> {deliveryDetails.deliveryMemo}</div>
                                  )}
                                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #BFDBFE' }}>
                                    <strong>배송 진행:</strong> {order.shipping_status === 'shipped' ? '배송 시작' : order.shipping_status === 'delivered' ? '배송 완료' : '배송 준비 중'}
                                    {order.shipping_carrier && <div><strong>택배사:</strong> {order.shipping_carrier}</div>}
                                    {order.tracking_number && <div><strong>운송장 번호:</strong> {order.tracking_number} {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">배송 조회</a>}</div>}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div style={{ ...statusInfoBoxStyle('pending'), background: '#F0F9FF', border: '#E0F2FE', marginTop: '15px' }}>
                                <div style={statusInfoTitleStyle}>📍 수령 행사 정보</div>
                                <div style={statusInfoContentStyle}>{order.pickup_event || '미지정 (현장 수령)'}</div>
                              </div>
                            )}

                            {order.memo && !order.memo.includes('[📦 통판 배송 정보]') && (
                              <div style={expandedMemoStyle}>
                                <strong>메모:</strong> {order.memo}
                              </div>
                            )}
                            {user && order.status === 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(order)}
                                style={deleteOrderButtonStyle}
                              >
                                취소된 주문 내역 삭제
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {renderPagination()}
      </>
    );
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    return (
      <div style={paginationStyle}>
        <button onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.max(1, p - 1)); }} disabled={currentPage === 1} style={pageBtnStyle}>이전</button>
        <span style={pageInfoStyle}>{currentPage} / {totalPages}</span>
        <button onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.min(totalPages, p + 1)); }} disabled={currentPage === totalPages} style={pageBtnStyle}>다음</button>
      </div>
    );
  };

  return (
    <div style={{...containerStyle, margin: isMobile ? '20px auto' : '40px auto'}}>
      <h2 style={{...titleStyle, fontSize: isMobile ? '24px' : '28px', marginBottom: isMobile ? '20px' : '40px'}}>주문 조회</h2>

      {user ? (
        <div style={{...memberSectionStyle, padding: isMobile ? '20px' : '40px'}}>
          <div style={{...welcomeBoxStyle, flexDirection: isMobile ? 'column' : 'row', padding: isMobile ? '20px' : '30px', textAlign: isMobile ? 'center' : 'left'}}>
            <img 
              src={user.user_metadata?.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png"} 
              alt="Avatar" 
              style={userAvatarStyle} 
            />
            <div>
              <h3 style={{...welcomeTitleStyle, fontSize: isMobile ? '18px' : '20px'}}>반갑습니다, {user.user_metadata?.full_name || "회원"}님!</h3>
              <p style={welcomeDescStyle}>디스코드 계정과 연동된 실시간 주문 내역입니다.</p>
            </div>
          </div>
          
          <h4 style={listTitleStyle}>최근 주문 내역</h4>
          {renderOrderTable()}
        </div>
      ) : (
        <div style={guestSectionStyle}>
          <div style={{...guestFormBoxStyle, padding: isMobile ? '30px 20px' : '40px'}}>
            <h3 style={{...guestTitleStyle, fontSize: isMobile ? '20px' : '22px'}}>비회원 주문 조회</h3>
            <p style={guestDescStyle}>주문 시 입력하신 이름과 연락처를 통해 주문 내역을 조회할 수 있습니다.</p>
            
            <form onSubmit={handleGuestInquiry} style={formStyle}>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>주문자 이름</label>
                <input 
                  type="text" 
                  value={guestInfo.name} 
                  onChange={(e) => setGuestInfo({...guestInfo, name: e.target.value})} 
                  placeholder="실명을 입력하세요"
                  required
                  style={inputStyle}
                />
              </div>
              <div style={inputGroupStyle}>
                <label style={labelStyle}>연락처</label>
                <input 
                  type="text" 
                  value={guestInfo.phone} 
                  onChange={(e) => setGuestInfo({...guestInfo, phone: formatPhoneNumber(e.target.value)})} 
                  placeholder="010-0000-0000"
                  required
                  style={inputStyle}
                />
              </div>
              <button type="submit" style={{...inquiryBtnStyle, padding: isMobile ? '12px' : '15px'}}>조회하기</button>
            </form>
          </div>

          {hasSearched && (
            <div ref={resultsRef} style={{ marginTop: isMobile ? '30px' : '50px', width: '100%' }}>
              <h4 style={listTitleStyle}>조회 결과</h4>
              {renderOrderTable()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const containerStyle = {
  maxWidth: '1000px',
  margin: '40px auto',
  padding: '0 20px',
};

const titleStyle = {
  fontSize: '28px',
  fontWeight: '900',
  color: '#0A2540',
  marginBottom: '40px',
};

const memberSectionStyle = {
  background: '#fff',
  padding: '40px',
  borderRadius: '20px',
  boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
};

const welcomeBoxStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '20px',
  background: '#F1F5F9',
  padding: '30px',
  borderRadius: '16px',
  marginBottom: '40px',
};

const userAvatarStyle = {
  width: '60px',
  height: '60px',
  borderRadius: '50%',
  border: '3px solid #5865F2',
};

const welcomeTitleStyle = {
  margin: 0,
  fontSize: '20px',
  color: '#0A2540',
};

const welcomeDescStyle = {
  margin: '5px 0 0 0',
  color: '#64748B',
  fontSize: '14px',
};

const listTitleStyle = {
  fontSize: '18px',
  fontWeight: '800',
  marginBottom: '20px',
  color: '#1E293B',
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
};

const tableHeaderStyle = {
  textAlign: 'center',
  borderBottom: '2px solid #E2E8F0',
  color: '#64748B',
  fontSize: '14px',
};

const thStyle = {
  padding: '15px 10px',
  fontWeight: '800',
};

const tdStyle = {
  padding: '15px 10px',
  color: '#334155',
};

const tableRowStyle = {
  borderBottom: '1px solid #F1F5F9',
  height: '60px',
};

const orderIdStyle = {
  fontWeight: 'bold',
  color: '#007BFF',
};

const statusBadgeStyle = (status) => {
  const styles = {
    pending: { bg: '#FEF3C7', color: '#92400E' },
    completed: { bg: '#DBEAFE', color: '#1E40AF' },
    cancelled: { bg: '#FEE2E2', color: '#991B1B' },
  };
  const current = styles[status] || styles.pending;
  return {
    padding: '6px 12px',
    borderRadius: '20px',
    fontSize: '12px',
    fontWeight: '800',
    background: current.bg,
    color: current.color,
    display: 'inline-block',
    border: `2px solid ${current.color}`,
  };
};

const paginationStyle = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '15px',
  marginTop: '30px',
};

const pageBtnStyle = {
  padding: '8px 16px',
  borderRadius: '8px',
  border: '1px solid #E2E8F0',
  background: '#fff',
  fontSize: '13px',
  fontWeight: '600',
  cursor: 'pointer',
};

const pageInfoStyle = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#64748B',
};

const guestSectionStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
};

const guestFormBoxStyle = {
  maxWidth: '500px',
  width: '100%',
  background: '#fff',
  padding: '40px',
  borderRadius: '20px',
  boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
};

const guestTitleStyle = {
  fontSize: '22px',
  fontWeight: '800',
  margin: '0 0 10px 0',
  textAlign: 'center',
};

const guestDescStyle = {
  fontSize: '14px',
  color: '#64748B',
  textAlign: 'center',
  lineHeight: '1.6',
  marginBottom: '30px',
};

const formStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
};

const inputGroupStyle = {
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
  padding: '12px 16px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '15px',
};

const inquiryBtnStyle = {
  marginTop: '10px',
  padding: '15px',
  background: '#0A2540',
  color: '#fff',
  border: 'none',
  borderRadius: '10px',
  fontSize: '16px',
  fontWeight: 'bold',
  cursor: 'pointer',
};

const expandedContainerStyle = {
  padding: '20px',
  background: '#fff',
  borderRadius: '12px',
  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)',
  border: '1px solid #E2E8F0',
};

const expandedHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '15px',
  borderBottom: '1px solid #F1F5F9',
  paddingBottom: '10px',
};

const expandedTitleStyle = {
  margin: 0,
  fontSize: '15px',
  fontWeight: '800',
  color: '#1E293B',
};

const expandedItemListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

const expandedItemRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '15px',
};

const expandedItemThumbWrapperStyle = {
  width: '50px',
  height: '50px',
  borderRadius: '8px',
  overflow: 'hidden',
  border: '1px solid #F1F5F9',
  background: '#fff',
};

const expandedItemThumbStyle = {
  width: '100%',
  height: '100%',
  objectFit: 'contain',
};

const expandedItemNameStyle = {
  fontSize: '14px',
  fontWeight: '700',
  color: '#1E293B',
};

const expandedItemQtyStyle = {
  fontSize: '12px',
  color: '#64748B',
  marginTop: '2px',
};

const totalSummaryStyle = {
  marginTop: '20px',
  paddingTop: '15px',
  borderTop: '2px dashed #E2E8F0',
};

const totalRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: '14px',
  fontWeight: '700',
  color: '#475569',
};

const totalPriceStyle = {
  fontSize: '18px',
  color: '#0A2540',
  fontWeight: '900',
};

const statusInfoBoxStyle = (status) => {
  const styles = {
    pending: { bg: '#FFFBEB', border: '#FEF3C7' },
    completed: { bg: '#F0F9FF', border: '#E0F2FE' },
    cancelled: { bg: '#FEF2F2', border: '#FEE2E2' },
  };
  const current = styles[status] || styles.pending;
  return {
    marginTop: '20px',
    padding: '15px',
    borderRadius: '10px',
    background: current.bg,
    border: `1px solid ${current.border}`,
  };
};

const statusInfoTitleStyle = {
  fontSize: '14px',
  fontWeight: '800',
  marginBottom: '8px',
};

const statusInfoContentStyle = {
  fontSize: '13px',
  lineHeight: '1.6',
  color: '#334155',
};

const expandedMemoStyle = {
  marginTop: '15px',
  padding: '12px',
  background: '#F8FAFC',
  borderRadius: '8px',
  fontSize: '13px',
  color: '#64748B',
  lineHeight: '1.5',
  border: '1px solid #F1F5F9',
};

const deleteOrderButtonStyle = {
  display: 'block',
  margin: '16px 0 0 auto',
  padding: '9px 14px',
  border: '1px solid #FECACA',
  borderRadius: '8px',
  background: '#FEF2F2',
  color: '#B91C1C',
  fontSize: '13px',
  fontWeight: '700',
  cursor: 'pointer'
};

const mobileOrderCardStyle = (isExpanded, isUltraSmall) => ({
  background: '#FFFFFF',
  borderRadius: '16px',
  padding: isUltraSmall ? '15px 12px' : '20px',
  border: `1px solid ${isExpanded ? '#007BFF' : '#F1F5F9'}`,
  boxShadow: isExpanded ? '0 10px 20px rgba(0,123,255,0.1)' : '0 2px 8px rgba(0,0,0,0.05)',
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  position: 'relative',
});

const mobileCardHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '12px',
  borderBottom: '1px solid #F8FAFC',
  paddingBottom: '10px',
};

const mobileCardBodyStyle = {
  display: 'flex',
  flexDirection: 'column',
};

export default Inquiry;
