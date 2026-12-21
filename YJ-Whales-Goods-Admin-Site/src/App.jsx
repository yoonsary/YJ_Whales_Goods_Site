import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import { uploadToR2 } from './r2';
import Modal from './components/Modal';
import './App.css';

const DEFAULT_IMG = 'https://placehold.co/800x800?text=No+Image';
const ITEMS_PER_PAGE = 10;

function AdminDashboard() {
  // 탭 상태 초기화 (localStorage에서 불러오기)
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('adminActiveTab') || 'products';
  });

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [shippingDrafts, setShippingDrafts] = useState({});
  const [events, setEvents] = useState([]);
  const [onsiteCart, setOnsiteCart] = useState([]); // 현장 판매 장바구니
  const [onsiteSales, setOnsiteSales] = useState([]); // 현장 판매 기록 (수익 확인용)
  const [revenueStats, setRevenueStats] = useState({ online: 0, onsite: 0, total: 0 });
  
  // 주문 방식 필터 상태 ('all' | 'delivery' | 'pickup')
  const [orderTypeFilter, setOrderTypeFilter] = useState('all');

  // 검색 및 페이지네이션 상태
  const [searchQuery, setSearchQuery] = useState(''); // 주문자 검색용
  const [productSearchQuery, setProductSearchQuery] = useState(''); // 상품명 검색용
  const [onsiteSearchQuery, setOnsiteSearchQuery] = useState(''); // 현장판매 상품 검색용
  
  // 수익 확인 날짜 필터
  const [revenueDateRange, setRevenueDateRange] = useState({
    start: new Date(new Date().setHours(0,0,0,0)).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });
  const [productsPage, setProductsPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [eventsPage, setEventsPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  
  // Form state
  const [eventFormData, setEventFormData] = useState({
    name: '',
    date: '',
    location: '',
    is_active: true
  });
  
  // 모달 상태 관리
  const [modal, setModal] = useState({ 
    isOpen: false, 
    message: '', 
    title: '알림', 
    type: 'alert',
    onConfirm: null 
  });

  // 취소 사유 모달 상태
  const [cancelModal, setCancelModal] = useState({ isOpen: false, orderId: null, reason: '' });

  // 주문 상세 펼치기 상태
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  // 모바일 장바구니 보기 상태
  const [showMobileCart, setShowMobileCart] = useState(false);

  // 탭 변경 시 localStorage 저장 및 body 클래스 제어
  useEffect(() => {
    localStorage.setItem('adminActiveTab', activeTab);
    if (activeTab === 'onsite') {
      document.body.classList.add('onsite-active');
    } else {
      document.body.classList.remove('onsite-active');
    }
    return () => document.body.classList.remove('onsite-active');
  }, [activeTab]);

  const showAlert = (message, title = '알림') => {
    setModal({ isOpen: true, message, title, type: 'alert', onConfirm: null });
  };

  const showConfirm = (message, onConfirm, title = '확인') => {
    setModal({ isOpen: true, message, title, type: 'confirm', onConfirm });
  };

  const closeAlert = () => {
    setModal({ ...modal, isOpen: false });
  };

  const fileInputRef = useRef(null);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    inventory: '',
    img: DEFAULT_IMG,
    status: 'on_sale',
    category: '',
    description: '',
    is_new: false
  });

  const [imageFile, setImageFile] = useState(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (activeTab === 'orders') {
      fetchOrders();
    } else if (activeTab === 'products') {
      fetchProducts();
    } else if (activeTab === 'events') {
      fetchEvents();
    }
  }, [activeTab]);

  const fetchInitialData = async () => {
    setLoading(true);
    await Promise.all([fetchProducts(), fetchCategories(), fetchOrders(), fetchEvents(), fetchRevenue()]);
    setLoading(false);
  };

  const fetchRevenue = async () => {
    try {
      // 1. 온라인 매출 (결제 완료 건만)
      const { data: onlineData, error: onlineError } = await supabase
        .from('orders')
        .select('total_amount, created_at')
        .eq('status', 'completed')
        .gte('created_at', `${revenueDateRange.start}T00:00:00Z`)
        .lte('created_at', `${revenueDateRange.end}T23:59:59Z`);
      
      if (onlineError) throw onlineError;

      // 2. 현장 매출
      const { data: onsiteData, error: onsiteError } = await supabase
        .from('onsite_sales')
        .select('id, total_amount, created_at, items_summary, sale_items')
        .gte('created_at', `${revenueDateRange.start}T00:00:00Z`)
        .lte('created_at', `${revenueDateRange.end}T23:59:59Z`);
      
      if (onsiteError) {
        if (onsiteError.code === 'PGRST116' || onsiteError.message.includes('relation "onsite_sales" does not exist')) {
          console.warn('onsite_sales 테이블이 없습니다. 현장 매출은 0으로 처리됩니다.');
          setOnsiteSales([]);
        } else {
          throw onsiteError;
        }
      } else {
        setOnsiteSales(onsiteData || []);
      }

      const onlineTotal = (onlineData || []).reduce((sum, item) => sum + item.total_amount, 0);
      const onsiteTotal = (onsiteData || []).reduce((sum, item) => sum + (item.total_amount || 0), 0);

      setRevenueStats({
        online: onlineTotal,
        onsite: onsiteTotal,
        total: onlineTotal + onsiteTotal
      });

    } catch (error) {
      console.error("수익 데이터 불러오기 오류:", error);
    }
  };

  useEffect(() => {
    if (activeTab === 'revenue') {
      fetchRevenue();
    }
  }, [activeTab, revenueDateRange]);

  const getShortSummary = (items, fallbackSummary) => {
    if (!items || !Array.isArray(items) || items.length === 0) return fallbackSummary || '-';
    if (items.length === 1) return `${items[0].name} ${items[0].quantity}개`;
    return `${items[0].name} 외 ${items.length - 1}건`;
  };

  const fetchEvents = async () => {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('date', { ascending: true });
      if (error) throw error;
      setEvents(data || []);
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  };

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products: ", error);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name');

      if (error) {
        console.warn("Categories fetch failed, using defaults:", error.message);
        throw error;
      }
      
      if (!data || data.length === 0) {
        const defaults = [{ name: '아크릴 스탠드' }, { name: '아크릴 키링' }, { name: '장패드' }];
        const { data: inserted, error: insertError } = await supabase
          .from('categories')
          .insert(defaults)
          .select();
        
        if (!insertError && inserted) {
          setCategories(inserted);
          if (!formData.category) setFormData(prev => ({ ...prev, category: inserted[0].name }));
        } else {
          setCategories(defaults.map((d, i) => ({ id: i, ...d })));
          if (!formData.category) setFormData(prev => ({ ...prev, category: defaults[0].name }));
        }
      } else {
        setCategories(data);
        if (!formData.category) setFormData(prev => ({ ...prev, category: data[0].name }));
      }
    } catch (error) {
      const localDefaults = [
        { id: 'temp1', name: '아크릴 스탠드' }, 
        { id: 'temp2', name: '아크릴 키링' }, 
        { id: 'temp3', name: '장패드' }
      ];
      setCategories(localDefaults);
      if (!formData.category) setFormData(prev => ({ ...prev, category: localDefaults[0].name }));
    }
  };

  const fetchOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error("Error fetching orders:", error);
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus, cancelReason = null) => {
    try {
      // 1. 기존 주문 정보를 가져와서 이전 상태와 아이템 확인
      const { data: oldOrder, error: fetchError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .single();
      
      if (fetchError) throw fetchError;

      // 2. 취소로 상태가 변경되는 경우 재고 복구 로직
      if (newStatus === 'cancelled' && oldOrder.status !== 'cancelled') {
        const items = oldOrder.order_items || [];
        for (const item of items) {
          try {
            const { data: prod, error: pError } = await supabase
              .from('products')
              .select('inventory, status')
              .eq('id', item.id)
              .single();
            
            if (!pError && prod) {
              const restoredInventory = (prod.inventory || 0) + item.quantity;
              const updateData = { inventory: restoredInventory };
              if (prod.status === 'sold_out' && restoredInventory > 0) {
                updateData.status = 'on_sale';
              }
              await supabase.from('products').update(updateData).eq('id', item.id);
            }
          } catch (err) {
            console.error(`재고 복구 실패 (상품 ID: ${item.id}):`, err);
          }
        }
      } 
      // 3. 취소 상태에서 다시 다른 상태로 변경되는 경우 (재고 다시 차감)
      else if (oldOrder.status === 'cancelled' && newStatus !== 'cancelled') {
        const items = oldOrder.order_items || [];
        for (const item of items) {
          try {
            const { data: prod, error: pError } = await supabase
              .from('products')
              .select('inventory, status')
              .eq('id', item.id)
              .single();
            
            if (!pError && prod) {
              const newInventory = Math.max(0, (prod.inventory || 0) - item.quantity);
              const updateData = { inventory: newInventory };
              if (newInventory === 0 && prod.status === 'on_sale') {
                updateData.status = 'sold_out';
              }
              await supabase.from('products').update(updateData).eq('id', item.id);
            }
          } catch (err) {
            console.error(`재고 다시 차감 실패 (상품 ID: ${item.id}):`, err);
          }
        }
      }

      // 4. 주문 상태 업데이트
      const updatePayload = { status: newStatus };
      if (newStatus === 'cancelled' && cancelReason) {
        updatePayload.cancel_reason = cancelReason;
      } else if (newStatus !== 'cancelled') {
        updatePayload.cancel_reason = null; // 취소가 아니면 사유 초기화
      }

      const { error } = await supabase
        .from('orders')
        .update(updatePayload)
        .eq('id', orderId);
      if (error) throw error;

      await fetchInitialData(); 
      showAlert('주문 상태가 변경되었습니다.');
      setCancelModal({ isOpen: false, orderId: null, reason: '' });
    } catch (error) {
      console.error("Error updating order:", error);
      showAlert('상태 변경에 실패했습니다.', '오류');
    }
  };

  const handleSaveShipping = async (order) => {
    const draft = shippingDrafts[order.id] || {};
    const payload = {
      p_order_id: order.id,
      p_shipping_status: draft.shipping_status ?? order.shipping_status ?? 'preparing',
      p_shipping_carrier: draft.shipping_carrier ?? order.shipping_carrier ?? '',
      p_tracking_number: draft.tracking_number ?? order.tracking_number ?? '',
      p_tracking_url: draft.tracking_url ?? order.tracking_url ?? ''
    };
    const { error } = await supabase.rpc('update_order_shipping', payload);
    if (error) {
      console.error('Failed to update shipping:', error);
      showAlert('배송 정보를 저장하지 못했습니다. DB 배송 스키마 적용 여부를 확인해 주세요.', '오류');
      return;
    }
    await fetchOrders();
    showAlert('배송 정보가 저장되었습니다.');
  };

  const handleStatusChangeClick = (orderId, newStatus) => {
    if (newStatus === 'cancelled') {
      setCancelModal({ isOpen: true, orderId, reason: '' });
    } else {
      handleUpdateOrderStatus(orderId, newStatus);
    }
  };

  const handleDeleteOrder = async (id) => {
    showConfirm('주문 내역을 삭제하시겠습니까?', async () => {
      try {
        const { error } = await supabase.from('orders').delete().eq('id', id);
        if (error) throw error;
        fetchOrders();
        showAlert('삭제되었습니다.');
      } catch (error) {
        console.error("Error deleting order:", error);
      }
    });
  };

  // 통판 여부 판별 헬퍼
  const isDeliveryOrder = (order) => {
    return order.order_type === 'delivery' || 
           (order.pickup_event && order.pickup_event.includes('통판')) ||
           (order.memo && order.memo.includes('[통판')) ||
           (order.memo && order.memo.includes('[📦 통판')) ||
           !!order.address;
  };

  // 배송지 정보 추출 헬퍼 (신규 컬럼 또는 memo fallback 지원)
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
    if (order.memo && (order.memo.includes('[통판') || order.memo.includes('[📦 통판'))) {
      const memoText = order.memo;
      const nameMatch = memoText.match(/수령인:\s*([^\n|]+)|받는사람:\s*([^\n|]+)/);
      const phoneMatch = memoText.match(/연락처:\s*([^\n|]+)/);
      const postalMatch = memoText.match(/우편번호:\s*([^\n|]+)|\[(\d{5})\]/);
      const addrMatch = memoText.match(/주소:\s*(?:\[([^\]]*)\])?\s*([^\n]+)/);
      const reqMatch = memoText.match(/배송요청:\s*([^\n]+)|요청사항:\s*([^\n]+)/);
      
      return {
        recipientName: (nameMatch ? (nameMatch[1] || nameMatch[2]) : order.buyer_name)?.trim(),
        recipientPhone: (phoneMatch ? phoneMatch[1] : order.phone)?.trim(),
        postalCode: (postalMatch ? (postalMatch[1] || postalMatch[2]) : '')?.trim(),
        address: (addrMatch ? addrMatch[2] : '')?.trim(),
        addressDetail: '',
        deliveryMemo: (reqMatch ? (reqMatch[1] || reqMatch[2]) : '')?.trim()
      };
    }
    return null;
  };

  // 배송 정보 클립보드 복사 헬퍼
  const handleCopyDeliveryInfo = (order, e) => {
    if (e) e.stopPropagation();
    const d = getDeliveryDetails(order);
    if (!d) {
      showAlert('배송지 정보가 없습니다.');
      return;
    }

    const copyText = `[주문번호: ${order.order_no}]\n수령인: ${d.recipientName}\n연락처: ${d.recipientPhone}\n우편번호: ${d.postalCode}\n주소: ${d.address} ${d.addressDetail}${d.deliveryMemo ? `\n배송요청: ${d.deliveryMemo}` : ''}`;
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyText).then(() => {
        showAlert('배송지 정보가 클립보드에 복사되었습니다.');
      }).catch(() => {
        showAlert('복사에 실패했습니다.');
      });
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = copyText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showAlert('배송지 정보가 클립보드에 복사되었습니다.');
    }
  };

  // 필터링 및 페이지네이션 로직
  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(productSearchQuery.toLowerCase())
  );
  
  // 주문 분류별 건수 집계
  const orderCounts = {
    all: orders.length,
    delivery: orders.filter(o => isDeliveryOrder(o)).length,
    pickup: orders.filter(o => !isDeliveryOrder(o)).length,
  };

  const filteredOrders = orders.filter(order => {
    const isDelivery = isDeliveryOrder(order);
    
    // 1. 주문 방식 필터
    if (orderTypeFilter === 'delivery' && !isDelivery) return false;
    if (orderTypeFilter === 'pickup' && isDelivery) return false;

    // 2. 검색어 필터
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const d = getDeliveryDetails(order);

    return (
      order.buyer_name?.toLowerCase().includes(q) ||
      order.order_no?.toLowerCase().includes(q) ||
      order.depositor_name?.toLowerCase().includes(q) ||
      order.phone?.includes(q) ||
      order.pickup_event?.toLowerCase().includes(q) ||
      d?.recipientName?.toLowerCase().includes(q) ||
      d?.recipientPhone?.includes(q) ||
      d?.address?.toLowerCase().includes(q)
    );
  });

  const paginatedProducts = filteredProducts.slice((productsPage - 1) * ITEMS_PER_PAGE, productsPage * ITEMS_PER_PAGE);
  const paginatedOrders = filteredOrders.slice((ordersPage - 1) * ITEMS_PER_PAGE, ordersPage * ITEMS_PER_PAGE);

  const totalProductPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);
  const totalOrderPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const { error } = await supabase
        .from('categories')
        .insert([{ name: newCategoryName.trim() }]);
      if (error) throw error;
      setNewCategoryName('');
      await fetchCategories();
      showAlert('카테고리가 추가되었습니다.');
    } catch (error) {
      console.error("Error adding category:", error);
      showAlert('카테고리 추가에 실패했습니다. (이미 존재하거나 DB 설정 확인 필요)', '오류');
    }
  };

  const handleDeleteCategory = async (e, id, name) => {
    e.stopPropagation(); // 모달 닫힘 방지
    showConfirm(`'${name}' 카테고리를 삭제하시겠습니까?`, async () => {
      try {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('id', id);
        if (error) throw error;
        await fetchCategories();
      } catch (error) {
        console.error("Error deleting category:", error);
        showAlert('삭제에 실패했습니다.', '오류');
      }
    });
  };

  const selectCategory = (name) => {
    setFormData(prev => ({ ...prev, category: name }));
    setShowCategoryModal(false);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (name === 'price' || name === 'inventory' ? (value === '' ? '' : parseInt(value) || 0) : value)
    }));
  };

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  const uploadImage = async () => {
    if (!imageFile) return formData.img;
    
    setUploading(true);
    try {
      const publicUrl = await uploadToR2(imageFile);
      return publicUrl;
    } catch (error) {
      console.error("Upload error:", error);
      showAlert("이미지 업로드에 실패했습니다. 기본 이미지를 사용합니다.", '오류');
      return DEFAULT_IMG;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const finalImgUrl = await uploadImage();
      
      const priceValue = formData.price === '' ? 0 : formData.price;
      const inventoryValue = formData.inventory === '' ? 0 : formData.inventory;
      
      let submissionStatus = formData.status;
      if (inventoryValue === 0 && submissionStatus === 'on_sale') {
        submissionStatus = 'sold_out';
      } else if (inventoryValue > 0 && submissionStatus === 'sold_out') {
        submissionStatus = 'on_sale';
      }

      const submissionData = { ...formData, price: priceValue, inventory: inventoryValue, img: finalImgUrl || DEFAULT_IMG, status: submissionStatus };

      if (editingId) {
        const { error } = await supabase
          .from('products')
          .update(submissionData)
          .eq('id', editingId);
        if (error) throw error;
        showAlert('상품이 수정되었습니다.');
      } else {
        const { error } = await supabase
          .from('products')
          .insert([submissionData]);
        if (error) throw error;
        showAlert('새 상품이 등록되었습니다.');
      }
      
      resetForm();
      fetchProducts();
      setShowProductModal(false);
    } catch (error) {
      console.error("Error saving product: ", error);
      showAlert('저장에 실패했습니다.', '오류');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      price: '',
      inventory: '',
      img: DEFAULT_IMG,
      status: 'on_sale',
      category: categories.length > 0 ? categories[0].name : '',
      description: '',
      is_new: false
    });
    setImageFile(null);
    setEditingId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEdit = (product) => {
    setEditingId(product.id);
    setFormData({
      name: product.name,
      price: product.price,
      inventory: product.inventory || 0,
      img: product.img || DEFAULT_IMG,
      status: product.status,
      category: product.category,
      description: product.description,
      is_new: product.is_new || false
    });
    setShowProductModal(true);
  };

  const handleSubmitEvent = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        const { error } = await supabase
          .from('events')
          .update(eventFormData)
          .eq('id', editingId);
        if (error) throw error;
        showAlert('행사 일정이 수정되었습니다.');
      } else {
        const { error } = await supabase
          .from('events')
          .insert([eventFormData]);
        if (error) throw error;
        showAlert('새 행사 일정이 등록되었습니다.');
      }
      resetEventForm();
      fetchEvents();
      setShowEventModal(false);
    } catch (error) {
      console.error("Error saving event:", error);
      showAlert('행사 저장에 실패했습니다.', '오류');
    }
  };

  const resetEventForm = () => {
    setEventFormData({
      name: '',
      date: '',
      location: '',
      is_active: true
    });
    setEditingId(null);
  };

  const handleEditEvent = (event) => {
    setEditingId(event.id);
    setEventFormData({
      name: event.name,
      date: event.date,
      location: event.location || '',
      is_active: event.is_active
    });
    setShowEventModal(true);
  };

  const handleDeleteEvent = async (id) => {
    showConfirm('행사 일정을 삭제하시겠습니까?', async () => {
      try {
        const { error } = await supabase.from('events').delete().eq('id', id);
        if (error) throw error;
        fetchEvents();
        showAlert('삭제되었습니다.');
      } catch (error) {
        console.error("Error deleting event:", error);
        showAlert('삭제에 실패했습니다.', '오류');
      }
    });
  };

  const openRegisterModal = () => {
    resetForm();
    setShowProductModal(true);
  };

  const handleDelete = async (id) => {
    showConfirm('정말 삭제하시겠습니까?', async () => {
      try {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;
        fetchProducts();
        showAlert('삭제되었습니다.');
      } catch (error) {
        console.error("Error deleting product: ", error);
      }
    });
  };

  // 현장 판매 관련 로직
  const handleAddToOnsiteCart = (product) => {
    if (product.inventory <= 0) {
      showAlert('재고가 없습니다.');
      return;
    }
    setOnsiteCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.inventory) {
          showAlert('재고보다 많이 담을 수 없습니다.');
          return prev;
        }
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const handleUpdateOnsiteCartQty = (id, newQty) => {
    const product = products.find(p => p.id === id);
    if (newQty > product.inventory) {
      showAlert('재고보다 많이 담을 수 없습니다.');
      return;
    }
    if (newQty <= 0) {
      handleRemoveFromOnsiteCart(id);
      return;
    }
    setOnsiteCart(prev => prev.map(item => item.id === id ? { ...item, quantity: newQty } : item));
  };

  const handleRemoveFromOnsiteCart = (id) => {
    setOnsiteCart(prev => prev.filter(item => item.id !== id));
  };

  const handleProcessOnsiteSale = async () => {
    if (onsiteCart.length === 0) return;
    
    showConfirm(`${totalOnsiteAmount.toLocaleString()}원 판매 처리를 진행하시겠습니까?`, async () => {
      setLoading(true);
      try {
        // 1. 재고 차감
        for (const item of onsiteCart) {
          const { data: prod, error: fetchError } = await supabase
            .from('products')
            .select('inventory, status')
            .eq('id', item.id)
            .single();
          
          if (fetchError) throw fetchError;
          
          const newInventory = Math.max(0, prod.inventory - item.quantity);
          const updateData = { inventory: newInventory };
          if (newInventory === 0) updateData.status = 'sold_out';

          const { error: updateError } = await supabase
            .from('products')
            .update(updateData)
            .eq('id', item.id);
          
          if (updateError) throw updateError;
        }

        // 2. 판매 기록 저장 (수익 확인용)
        const onsiteSaleRecord = {
          total_amount: totalOnsiteAmount,
          items_summary: onsiteCart.map(item => `${item.name} x${item.quantity}`).join(', '),
          sale_items: onsiteCart // 전체 데이터 보관
        };

        const { error: logError } = await supabase
          .from('onsite_sales')
          .insert([onsiteSaleRecord]);
        
        if (logError) {
          console.warn("판매 기록 저장 실패 (테이블 확인 필요):", logError.message);
          // 테이블이 없더라도 재고는 차감되었으므로 계속 진행
        }
        
        showAlert('판매 처리가 완료되었습니다.');
        setOnsiteCart([]);
        fetchProducts();
      } catch (error) {
        console.error("현장 판매 처리 오류:", error);
        showAlert('판매 처리 중 오류가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    });
  };

  const totalOnsiteAmount = onsiteCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const filteredOnsiteProducts = products.filter(p => 
    p.name.toLowerCase().includes(onsiteSearchQuery.toLowerCase()) && p.status !== 'hidden'
  );

  return (
    <div style={containerStyle}>
      <header style={headerStyle}>
        <h1 style={titleStyle}>YJ Whales Admin</h1>
        <p style={subtitleStyle}>상품 관리 및 주문 데이터베이스 제어</p>
      </header>

      {/* 탭 메뉴 */}
      <div className="tab-container">
        <button onClick={() => setActiveTab('products')} style={activeTab === 'products' ? activeTabStyle : tabStyle}>상품 관리</button>
        <button onClick={() => setActiveTab('events')} style={activeTab === 'events' ? activeTabStyle : tabStyle}>행사 일정 관리</button>
        <button onClick={() => setActiveTab('orders')} style={activeTab === 'orders' ? activeTabStyle : tabStyle}>주문 확인</button>
        <button onClick={() => setActiveTab('onsite')} style={activeTab === 'onsite' ? activeTabStyle : tabStyle}>현장 판매</button>
        <button onClick={() => setActiveTab('revenue')} style={activeTab === 'revenue' ? activeTabStyle : tabStyle}>수익 확인</button>
      </div>

      <Modal 
        isOpen={modal.isOpen} message={modal.message} title={modal.title} 
        type={modal.type} onConfirm={modal.onConfirm} onClose={closeAlert} 
      />

      {/* 취소 사유 입력 모달 */}
      {cancelModal.isOpen && (
        <div style={modalOverlayStyle}>
          <div className="modal-content" style={{ ...modalContentStyle, maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>주문 취소 사유 입력</h3>
            <p style={{ fontSize: '14px', color: '#64748B', marginBottom: '15px' }}>사용자에게 노출될 취소 사유를 적어주세요.</p>
            <textarea 
              style={{ ...inputStyle, height: '100px', marginBottom: '20px', resize: 'none' }}
              placeholder="예: 재고 소진, 입금 확인 불가 등"
              value={cancelModal.reason}
              onChange={(e) => setCancelModal({ ...cancelModal, reason: e.target.value })}
            />
            <div style={{ display: 'flex', gap: '10px' }}>
              <button style={cancelButtonStyle} onClick={() => setCancelModal({ ...cancelModal, isOpen: false })}>닫기</button>
              <button style={submitButtonStyle} onClick={() => handleUpdateOrderStatus(cancelModal.orderId, 'cancelled', cancelModal.reason)}>확인</button>
            </div>
          </div>
        </div>
      )}

      {/* 상품 등록/수정 모달 */}
      {showProductModal && (
        <div style={modalOverlayStyle}>
          <div style={{ ...modalContentStyle, maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ ...sectionTitleStyle, marginBottom: 0, border: 'none' }}>{editingId ? '상품 수정' : '새 상품 등록'}</h2>
              <button onClick={() => setShowProductModal(false)} style={{ border: 'none', background: 'none', fontSize: '24px', cursor: 'pointer' }}>×</button>
            </div>
            
            <form onSubmit={handleSubmit} style={formStyle}>
              <div style={formGroupStyle}>
                <label style={labelStyle}>상품명</label>
                <input style={inputStyle} type="text" name="name" value={formData.name} onChange={handleInputChange} required />
              </div>
              <div className="responsive-form-row">
                <div className="form-group"><label style={labelStyle}>가격 (원)</label><input style={inputStyle} type="number" name="price" value={formData.price} onChange={handleInputChange} placeholder="가격을 입력하세요" required /></div>
                <div className="form-group"><label style={labelStyle}>재고 수량</label><input style={inputStyle} type="number" name="inventory" value={formData.inventory} onChange={handleInputChange} placeholder="재고를 입력하세요" required /></div>
                <div className="form-group">
                  <label style={labelStyle}>카테고리</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input style={{ ...inputStyle, flex: 1, cursor: 'pointer' }} type="text" value={formData.category || '카테고리를 선택하세요'} onClick={() => setShowCategoryModal(true)} readOnly required />
                    <button type="button" onClick={() => setShowCategoryModal(true)} style={{ ...seedBtnStyle, marginBottom: 0, padding: '0 15px' }}>변경</button>
                  </div>
                </div>
              </div>
              <div style={formGroupStyle}>
                <label style={labelStyle}>상품 이미지 (파일 업로드)</label>
                <input style={inputStyle} type="file" accept="image/*" onChange={handleFileChange} ref={fileInputRef} />
                {imageFile && <p style={{ fontSize: '12px', color: '#007BFF', margin: '5px 0 0 0' }}>선택됨: {imageFile.name}</p>}
                {!imageFile && editingId && <p style={{ fontSize: '12px', color: '#64748B', margin: '5px 0 0 0' }}>이미지를 변경하지 않으려면 비워두세요.</p>}
                {!imageFile && !editingId && <p style={{ fontSize: '12px', color: '#64748B', margin: '5px 0 0 0' }}>이미지를 선택하지 않으면 기본 이미지가 사용됩니다.</p>}
              </div>
              <div className="responsive-form-row">
                <div className="form-group">
                  <label style={labelStyle}>판매 상태</label>
                  <select style={inputStyle} name="status" value={formData.status} onChange={handleInputChange}>
                    <option value="on_sale">판매중</option><option value="sold_out">품절</option><option value="hidden">숨김</option>
                  </select>
                </div>
                <div className="form-group checkbox-group">
                  <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                    <input type="checkbox" name="is_new" checked={formData.is_new} onChange={handleInputChange} style={{ width: '18px', height: '18px', margin: 0 }} />
                    신규 상품 (메인 홈 노출)
                  </label>
                </div>
              </div>
              <div style={formGroupStyle}>
                <label style={labelStyle}>상품 설명</label>
                <textarea style={{ ...inputStyle, height: '100px', resize: 'vertical' }} name="description" value={formData.description} onChange={handleInputChange} required />
              </div>
              <div style={{ ...buttonGroupStyle, justifyContent: 'center' }}>
                <button type="button" onClick={() => setShowProductModal(false)} style={cancelButtonStyle}>닫기</button>
                <button type="submit" style={{ ...submitButtonStyle, maxWidth: '200px' }} disabled={uploading}>{uploading ? '업로드 중...' : (editingId ? '수정 완료' : '상품 등록')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 카테고리 관리 모달 (상품 모달보다 위에 떠야 하므로 zIndex 높임) */}
      {showCategoryModal && (
        <div style={{ ...modalOverlayStyle, zIndex: 1100 }}>
          <div style={modalContentStyle} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0 }}>카테고리 선택 및 관리</h3>
              <button onClick={() => setShowCategoryModal(false)} style={{ border: 'none', background: 'none', fontSize: '24px', cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
              <input style={{ ...inputStyle, flex: 1 }} type="text" placeholder="새 카테고리 추가" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} />
              <button onClick={handleAddCategory} style={{ ...seedBtnStyle, marginBottom: 0 }}>추가</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
              {categories.map(cat => (
                <div key={cat.id} onClick={() => selectCategory(cat.name)} style={{ ...catRowStyle, background: formData.category === cat.name ? '#EFF6FF' : '#F8FAFC', border: formData.category === cat.name ? '2px solid #3B82F6' : '1px solid #E2E8F0' }}>
                  <span style={{ fontWeight: '600', color: formData.category === cat.name ? '#1D4ED8' : '#334155' }}>{cat.name}</span>
                  <button onClick={(e) => handleDeleteCategory(e, cat.id, cat.name)} style={catDelBtnStyle}>삭제</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 행사 등록/수정 모달 */}
      {showEventModal && (
        <div style={modalOverlayStyle}>
          <div style={{ ...modalContentStyle, maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ ...sectionTitleStyle, marginBottom: 0, border: 'none' }}>{editingId ? '행사 일정 수정' : '새 행사 등록'}</h2>
              <button onClick={() => setShowEventModal(false)} style={{ border: 'none', background: 'none', fontSize: '24px', cursor: 'pointer' }}>×</button>
            </div>
            
            <form onSubmit={handleSubmitEvent} style={formStyle}>
              <div style={formGroupStyle}>
                <label style={labelStyle}>행사 명칭</label>
                <input style={inputStyle} type="text" value={eventFormData.name} onChange={(e) => setEventFormData({...eventFormData, name: e.target.value})} placeholder="예: 7월 서코, 코믹월드 등" required />
              </div>
              <div style={formGroupStyle}>
                <label style={labelStyle}>행사 날짜</label>
                <input style={inputStyle} type="text" value={eventFormData.date} onChange={(e) => setEventFormData({...eventFormData, date: e.target.value})} placeholder="예: 2024-07-20 (토)" required />
              </div>
              <div style={formGroupStyle}>
                <label style={labelStyle}>장소</label>
                <input style={inputStyle} type="text" value={eventFormData.location} onChange={(e) => setEventFormData({...eventFormData, location: e.target.value})} placeholder="예: 킨텍스 제2전시장" />
              </div>
              <div style={formGroupStyle}>
                <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={eventFormData.is_active} onChange={(e) => setEventFormData({...eventFormData, is_active: e.target.checked})} style={{ width: '18px', height: '18px' }} />
                  활성화 (주문 시 선택 가능)
                </label>
              </div>
              <div style={{ ...buttonGroupStyle, justifyContent: 'center' }}>
                <button type="button" onClick={() => setShowEventModal(false)} style={cancelButtonStyle}>닫기</button>
                <button type="submit" style={{ ...submitButtonStyle, maxWidth: '200px' }}>{editingId ? '수정 완료' : '행사 등록'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'products' ? (
        <section className="list-section" style={listSectionStyle}>
          <div style={sectionHeaderStyle}>
            <h2 style={{ ...sectionTitleStyle, margin: 0 }}>등록 상품 관리 리스트</h2>
            <div className="section-header-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input type="text" placeholder="상품명 검색" style={{ ...inputStyle, padding: '8px 15px', width: '200px', fontSize: '14px' }} value={productSearchQuery} onChange={(e) => { setProductSearchQuery(e.target.value); setProductsPage(1); }} />
              <button onClick={openRegisterModal} style={smallRegisterBtnStyle}>+ 새 상품 등록</button>
            </div>
          </div>
          {loading ? <p>로딩 중...</p> : (
            <>
              <div style={tableWrapperStyle}>
                <table className="responsive-table">
                  <thead>
                    <tr style={tableHeaderRowStyle}>
                      <th style={{ ...thStyle, width: '100px' }}>이미지</th>
                      <th style={{ ...thStyle, textAlign: 'left' }}>상품명</th>
                      <th className="hide-on-mobile" style={{ ...thStyle, width: '140px' }}>카테고리</th>
                      <th style={{ ...thStyle, width: '120px' }}>가격</th>
                      <th style={{ ...thStyle, width: '100px' }}>재고</th>
                      <th style={{ ...thStyle, width: '130px' }}>판매상태</th>
                      <th style={{ ...thStyle, width: '150px' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProducts.map(product => (
                      <tr key={product.id} style={trStyle}>
                        <td style={tdStyle} data-label="이미지"><div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}><img src={product.img || DEFAULT_IMG} alt={product.name} style={thumbnailStyle} />{product.is_new && <span style={newBadgeStyle}>NEW</span>}</div></td>
                        <td style={{ ...tdStyle, textAlign: 'left', fontWeight: 'bold' }} data-label="상품명"><span className="text-truncate">{product.name}</span></td>
                        <td className="hide-on-mobile" style={tdStyle} data-label="카테고리">{product.category}</td>
                        <td className="price-cell" style={{ ...tdStyle, fontWeight: '700' }} data-label="가격">{product.price.toLocaleString()}원</td>
                        <td style={{ ...tdStyle, fontWeight: 'bold', color: product.inventory <= 5 ? '#EF4444' : '#334155' }} data-label="재고">{product.inventory?.toLocaleString() || 0}개</td>
                        <td style={tdStyle} data-label="판매상태"><span className="status-badge" style={statusBadgeStyle(product.status)}>{product.status === 'on_sale' ? '판매중' : product.status === 'sold_out' ? '품절' : '숨김'}</span></td>
                        <td style={tdStyle} data-label="관리"><div className="action-btn-group"><button onClick={() => handleEdit(product)} className="action-btn edit-btn" style={editBtnStyle}>수정</button><button onClick={() => handleDelete(product.id)} className="action-btn delete-btn" style={deleteBtnStyle}>삭제</button></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination currentPage={productsPage} totalPages={totalProductPages} onPageChange={setProductsPage} />
            </>
          )}
        </section>
      ) : activeTab === 'events' ? (
        <section className="list-section" style={listSectionStyle}>
          <div style={sectionHeaderStyle}>
            <h2 style={{ ...sectionTitleStyle, margin: 0 }}>행사 일정 관리 리스트</h2>
            <div className="section-header-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <div style={{ width: '200px' }}></div>
              <button onClick={() => { resetEventForm(); setShowEventModal(true); }} style={smallRegisterBtnStyle}>+ 새 행사 등록</button>
            </div>
          </div>
          {loading ? <p>로딩 중...</p> : events.length === 0 ? <p style={emptyMsgStyle}>등록된 행사 일정이 없습니다.</p> : (
            <>
              <div style={tableWrapperStyle}>
                <table className="responsive-table">
                  <thead>
                    <tr style={tableHeaderRowStyle}>
                      <th style={{ ...thStyle, textAlign: 'left' }}>행사명</th>
                      <th style={{ ...thStyle, width: '180px' }}>날짜</th>
                      <th style={{ ...thStyle, textAlign: 'left' }}>장소</th>
                      <th style={{ ...thStyle, width: '130px' }}>진행상태</th>
                      <th style={{ ...thStyle, width: '150px' }}>관리</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map(event => (
                      <tr key={event.id} style={trStyle}>
                        <td style={{ ...tdStyle, textAlign: 'left', fontWeight: 'bold' }} data-label="행사명"><span className="text-truncate">{event.name}</span></td>
                        <td style={tdStyle} data-label="날짜">{event.date}</td>
                        <td style={{ ...tdStyle, textAlign: 'left' }} data-label="장소" className="hide-on-mobile">{event.location || '-'}</td>
                        <td style={tdStyle} data-label="진행상태">
                          <span className="status-badge" style={{ 
                            background: event.is_active ? '#DCFCE7' : '#F3F4F6', color: event.is_active ? '#166534' : '#475569', border: `2px solid ${event.is_active ? '#166534' : '#475569'}`
                          }}>
                            {event.is_active ? '활성' : '비활성'}
                          </span>
                        </td>
                        <td style={tdStyle} data-label="관리">
                          <div className="action-btn-group">
                            <button onClick={() => handleEditEvent(event)} className="action-btn edit-btn" style={editBtnStyle}>수정</button>
                            <button onClick={() => handleDeleteEvent(event.id)} className="action-btn delete-btn" style={deleteBtnStyle}>삭제</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : activeTab === 'orders' ? (
        <section className="list-section" style={listSectionStyle}>
          <div style={sectionHeaderStyle}>
            <h2 style={{ ...sectionTitleStyle, margin: 0 }}>주문 내역 관리 리스트</h2>
            <div className="section-header-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input 
                type="text" 
                placeholder="주문자, 입금자, 수령인, 주소 검색" 
                style={{ ...inputStyle, padding: '8px 15px', width: '250px', fontSize: '14px' }} 
                value={searchQuery} 
                onChange={(e) => { setSearchQuery(e.target.value); setOrdersPage(1); }} 
              />
            </div>
          </div>

          {/* 주문 구분 서브 탭 (전체 / 통판 / 현장수령) */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <button 
              type="button"
              onClick={() => { setOrderTypeFilter('all'); setOrdersPage(1); }}
              style={{
                padding: '8px 18px',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                border: orderTypeFilter === 'all' ? '2px solid #007BFF' : '1px solid #CBD5E1',
                background: orderTypeFilter === 'all' ? '#007BFF' : '#FFFFFF',
                color: orderTypeFilter === 'all' ? '#FFFFFF' : '#64748B',
                transition: 'all 0.15s ease'
              }}
            >
              전체 주문 ({orderCounts.all})
            </button>
            <button 
              type="button"
              onClick={() => { setOrderTypeFilter('delivery'); setOrdersPage(1); }}
              style={{
                padding: '8px 18px',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                border: orderTypeFilter === 'delivery' ? '2px solid #2563EB' : '1px solid #CBD5E1',
                background: orderTypeFilter === 'delivery' ? '#EFF6FF' : '#FFFFFF',
                color: orderTypeFilter === 'delivery' ? '#1D4ED8' : '#64748B',
                transition: 'all 0.15s ease'
              }}
            >
              통판 / 택배 ({orderCounts.delivery})
            </button>
            <button 
              type="button"
              onClick={() => { setOrderTypeFilter('pickup'); setOrdersPage(1); }}
              style={{
                padding: '8px 18px',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                border: orderTypeFilter === 'pickup' ? '2px solid #7E22CE' : '1px solid #CBD5E1',
                background: orderTypeFilter === 'pickup' ? '#F3E8FF' : '#FFFFFF',
                color: orderTypeFilter === 'pickup' ? '#7E22CE' : '#64748B',
                transition: 'all 0.15s ease'
              }}
            >
              현장 수령 ({orderCounts.pickup})
            </button>
          </div>

          {loading ? <p>로딩 중...</p> : filteredOrders.length === 0 ? <p style={emptyMsgStyle}>{searchQuery ? '검색 결과가 없습니다.' : '접수된 주문이 없습니다.'}</p> : (
            <>
              <div style={{ ...tableWrapperStyle }}>
                <table className="responsive-table" style={{ ...tableStyle }}>
                  <thead>
                    <tr style={tableHeaderRowStyle}>
                      <th style={{ ...thStyle, width: '150px', textAlign: 'left' }}>주문번호/일자</th>
                      <th style={{ ...thStyle, width: '90px' }}>구분</th>
                      <th style={{ ...thStyle, width: '120px', textAlign: 'left' }}>주문자</th>
                      <th style={{ ...thStyle, width: '220px', textAlign: 'left' }}>수령 / 배송지</th>
                      <th style={{ ...thStyle, textAlign: 'left' }}>판매내용</th>
                      <th style={{ ...thStyle, width: '110px' }}>결제금액</th>
                      <th style={{ ...thStyle, width: '130px' }}>주문상태</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedOrders.map(order => {
                      const isDelivery = isDeliveryOrder(order);
                      const deliveryDetails = isDelivery ? getDeliveryDetails(order) : null;

                      return (
                        <React.Fragment key={order.id}>
                          <tr 
                            style={{ ...trStyle, cursor: 'pointer', background: expandedOrderId === order.id ? '#F8FAFC' : '#FFFFFF' }}
                            onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)}
                          >
                            <td style={{ ...tdStyle, textAlign: 'left' }} data-label="주문번호/일자">
                              <div className="no-flex-mobile">
                                <span style={orderNoStyle}>{order.order_no}</span><br/>
                                <span style={orderDateStyle}>{new Date(order.created_at).toLocaleDateString()}</span>
                              </div>
                            </td>

                            <td style={tdStyle} data-label="구분">
                              <span style={{
                                display: 'inline-block',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: '800',
                                background: isDelivery ? '#EFF6FF' : '#F3E8FF',
                                color: isDelivery ? '#1D4ED8' : '#7E22CE',
                                border: `1px solid ${isDelivery ? '#BFDBFE' : '#E9D5FF'}`
                              }}>
                                {isDelivery ? '통판' : '현장'}
                              </span>
                            </td>

                            <td style={{ ...tdStyle, textAlign: 'left' }} data-label="주문자">
                              <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#1E293B' }}>{order.buyer_name}</div>
                              {order.depositor_name && order.depositor_name !== order.buyer_name && (
                                <div style={{ fontSize: '11px', color: '#64748B' }}>입금: {order.depositor_name}</div>
                              )}
                            </td>

                            <td style={{ ...tdStyle, textAlign: 'left' }} data-label="수령/배송지">
                              {isDelivery && deliveryDetails ? (
                                <div style={{ fontSize: '12px', color: '#334155' }}>
                                  <div style={{ fontWeight: '700', color: '#1E40AF' }}>
                                    {deliveryDetails.recipientName} ({deliveryDetails.recipientPhone})
                                  </div>
                                  <div className="text-truncate" style={{ color: '#64748B', maxWidth: '200px' }} title={`${deliveryDetails.postalCode ? `[${deliveryDetails.postalCode}] ` : ''}${deliveryDetails.address} ${deliveryDetails.addressDetail}`}>
                                    {deliveryDetails.postalCode ? `[${deliveryDetails.postalCode}] ` : ''}{deliveryDetails.address}
                                  </div>
                                </div>
                              ) : (
                                <div style={{ fontSize: '12px', color: '#7E22CE', fontWeight: '600' }}>
                                  {order.pickup_event || '현장 수령'}
                                </div>
                              )}
                            </td>

                            <td style={{ ...tdStyle, textAlign: 'left' }} data-label="판매내용">
                              <div className="text-truncate" style={{ ...itemsSummaryStyle, fontSize: '13px', color: '#64748B', maxWidth: '280px' }}>
                                {(() => {
                                  let items = order.order_items;
                                  if (typeof items === 'string') {
                                    try { items = JSON.parse(items); } catch (e) { items = null; }
                                  }
                                  if (Array.isArray(items) && items.length > 0) {
                                    const firstItem = items[0].name;
                                    const count = items.length;
                                    return count > 1 ? `${firstItem} 외 ${count - 1}건` : firstItem;
                                  }
                                  return order.items_summary;
                                })()}
                              </div>
                            </td>
                            <td className="price-cell" style={{ ...tdStyle, fontWeight: '700' }} data-label="결제금액">{order.total_amount.toLocaleString()}원</td>
                            <td style={tdStyle} onClick={(e) => e.stopPropagation()} data-label="주문상태">
                              <select 
                                value={order.status} 
                                onChange={(e) => handleStatusChangeClick(order.id, e.target.value)} 
                                style={statusSelectStyle(order.status)}
                              >
                                <option value="pending">입금 확인중</option>
                                <option value="completed">결제 완료</option>
                                <option value="cancelled">주문 취소</option>
                              </select>
                            </td>
                          </tr>
                          {expandedOrderId === order.id && (
                            <tr>
                              <td colSpan="7" className="expanded-details-td" style={{ padding: '0 20px 20px 20px', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                                <div style={{ 
                                  background: '#FFFFFF', 
                                  padding: '20px', 
                                  borderRadius: '12px', 
                                  border: '1px solid #E2E8F0',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '15px'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                                    <span style={{ fontWeight: '800', color: '#1E293B', fontSize: '16px' }}>
                                      주문 상세 정보 <span style={{ fontSize: '13px', fontWeight: 'normal', color: isDelivery ? '#1D4ED8' : '#7E22CE' }}>({isDelivery ? '통판 / 택배배송' : '현장 수령'})</span>
                                    </span>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                      {isDelivery && deliveryDetails && (
                                        <button 
                                          type="button"
                                          onClick={(e) => handleCopyDeliveryInfo(order, e)} 
                                          style={{ ...smallRegisterBtnStyle, padding: '4px 10px', fontSize: '12px', background: '#0284C7' }}
                                        >
                                          배송 정보 복사
                                        </button>
                                      )}
                                      <button 
                                        type="button"
                                        onClick={() => handleDeleteOrder(order.id)} 
                                        style={{ ...deleteBtnStyle, padding: '4px 10px', fontSize: '12px', borderRadius: '6px', border: 'none', cursor: 'pointer' }}
                                      >
                                        주문 삭제
                                      </button>
                                    </div>
                                  </div>

                                  {/* 통판 배송지 상세 박스 */}
                                  {isDelivery && deliveryDetails && (
                                    <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '15px' }}>
                                      <div style={{ fontWeight: '800', color: '#1E40AF', marginBottom: '10px', fontSize: '14px' }}>
                                        통판 배송지 정보
                                      </div>
                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '13px' }}>
                                        <div>
                                          <span style={{ color: '#64748B' }}>받는 사람: </span>
                                          <strong>{deliveryDetails.recipientName}</strong>
                                        </div>
                                        <div>
                                          <span style={{ color: '#64748B' }}>받는 사람 연락처: </span>
                                          <strong>{deliveryDetails.recipientPhone}</strong>
                                        </div>
                                        <div>
                                          <span style={{ color: '#64748B' }}>우편번호: </span>
                                          <strong>{deliveryDetails.postalCode || '미입력'}</strong>
                                        </div>
                                        <div style={{ gridColumn: '1 / -1' }}>
                                          <span style={{ color: '#64748B' }}>배송 주소: </span>
                                          <strong style={{ color: '#0A2540' }}>{deliveryDetails.address} {deliveryDetails.addressDetail}</strong>
                                        </div>
                                        {deliveryDetails.deliveryMemo && (
                                          <div style={{ gridColumn: '1 / -1', color: '#2563EB' }}>
                                          <span style={{ color: '#64748B' }}>배송 메모: </span>
                                          {deliveryDetails.deliveryMemo}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {isDelivery && (
                                    <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '15px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                                      <label style={gateLabelStyle}>배송 상태
                                        <select style={inputStyle} value={(shippingDrafts[order.id]?.shipping_status ?? order.shipping_status ?? 'preparing')} onChange={e => setShippingDrafts(prev => ({ ...prev, [order.id]: { ...prev[order.id], shipping_status: e.target.value } }))}>
                                          <option value="preparing">배송 준비 중</option><option value="shipped">배송 시작</option><option value="delivered">배송 완료</option>
                                        </select>
                                      </label>
                                      <label style={gateLabelStyle}>택배사<input style={inputStyle} value={shippingDrafts[order.id]?.shipping_carrier ?? order.shipping_carrier ?? ''} placeholder="예: CJ대한통운" onChange={e => setShippingDrafts(prev => ({ ...prev, [order.id]: { ...prev[order.id], shipping_carrier: e.target.value } }))} /></label>
                                      <label style={gateLabelStyle}>운송장 번호<input style={inputStyle} value={shippingDrafts[order.id]?.tracking_number ?? order.tracking_number ?? ''} onChange={e => setShippingDrafts(prev => ({ ...prev, [order.id]: { ...prev[order.id], tracking_number: e.target.value } }))} /></label>
                                      <label style={gateLabelStyle}>배송 조회 URL<input style={inputStyle} value={shippingDrafts[order.id]?.tracking_url ?? order.tracking_url ?? ''} placeholder="택배사 조회 링크" onChange={e => setShippingDrafts(prev => ({ ...prev, [order.id]: { ...prev[order.id], tracking_url: e.target.value } }))} /></label>
                                      <button type="button" style={{ ...smallRegisterBtnStyle, alignSelf: 'end' }} onClick={() => handleSaveShipping(order)}>배송 정보 저장</button>
                                    </div>
                                  )}

                                  {/* 현장 수령 정보 박스 */}
                                  {!isDelivery && (
                                    <div style={{ background: '#FAF5FF', border: '1px solid #E9D5FF', borderRadius: '10px', padding: '15px' }}>
                                      <div style={{ fontWeight: '800', color: '#7E22CE', marginBottom: '8px', fontSize: '14px' }}>
                                        현장 수령 행사 정보
                                      </div>
                                      <div style={{ fontSize: '13px', color: '#1E293B' }}>
                                        <strong>수령 희망 행사: </strong>{order.pickup_event || '미지정'}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* 주문자 기본 정보 */}
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                                    <div>
                                      <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '3px' }}>주문자명 / 연락처</div>
                                      <div style={{ fontWeight: '700', color: '#334155', fontSize: '13px' }}>{order.buyer_name} / {order.phone}</div>
                                    </div>
                                    <div>
                                      <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '3px' }}>입금자명</div>
                                      <div style={{ fontWeight: '700', color: '#334155', fontSize: '13px' }}>{order.depositor_name || order.buyer_name}</div>
                                    </div>
                                    {order.user_email && (
                                      <div>
                                        <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '3px' }}>이메일</div>
                                        <div style={{ fontWeight: '700', color: '#334155', fontSize: '13px' }}>{order.user_email}</div>
                                      </div>
                                    )}
                                    {order.discord_username && (
                                      <div>
                                        <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '3px' }}>디스코드 계정</div>
                                        <div style={{ fontWeight: '700', color: '#5865F2', fontSize: '13px' }}>{order.discord_username}</div>
                                      </div>
                                    )}
                                  </div>

                                  <div>
                                    <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '5px' }}>주문 상품 목록</div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: '#F8FAFC', padding: '12px', borderRadius: '8px' }}>
                                      {(() => {
                                        let items = order.order_items;
                                        if (typeof items === 'string') {
                                          try { items = JSON.parse(items); } catch (e) { items = null; }
                                        }
                                        if (Array.isArray(items) && items.length > 0) {
                                          return items.map((item, idx) => (
                                            <div key={idx} className="order-item-row">
                                              <span className="order-item-name">{item.name} x {item.quantity}</span>
                                              <span className="order-item-price">{item.price ? `${(item.price * item.quantity).toLocaleString()}원` : ''}</span>
                                            </div>
                                          ));
                                        }
                                        return <div style={{ fontSize: '14px', color: '#64748B' }}>{order.items_summary}</div>;
                                      })()}
                                    </div>
                                  </div>

                                  {order.memo && !order.memo.includes('[📦 통판 배송 정보]') && !order.memo.includes('[통판 배송지 정보]') && (
                                    <div>
                                      <div style={{ fontSize: '12px', color: '#94A3B8', marginBottom: '5px' }}>주문 메모</div>
                                      <div style={{ ...memoStyle, margin: 0, whiteSpace: 'pre-wrap' }}>{order.memo}</div>
                                    </div>
                                  )}

                                  {order.cancel_reason && order.status === 'cancelled' && (
                                    <div>
                                      <div style={{ fontSize: '12px', color: '#EF4444', marginBottom: '5px' }}>취소 사유</div>
                                      <div style={{ padding: '10px', background: '#FEE2E2', color: '#B91C1C', borderRadius: '8px', fontSize: '13px' }}>
                                        {order.cancel_reason}
                                      </div>
                                    </div>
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
              <Pagination currentPage={ordersPage} totalPages={totalOrderPages} onPageChange={setOrdersPage} />
            </>
          )}
        </section>
      ) : activeTab === 'revenue' ? (
        <section className="list-section" style={listSectionStyle}>
          <div style={sectionHeaderStyle}>
            <h2 style={{ ...sectionTitleStyle, margin: 0 }}>수익 확인 및 통계</h2>
            <div className="section-header-controls" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input 
                type="date" 
                style={{ ...inputStyle, padding: '8px 10px', width: '150px', fontSize: '14px' }} 
                value={revenueDateRange.start} 
                onChange={(e) => setRevenueDateRange({ ...revenueDateRange, start: e.target.value })} 
              />
              <span style={{ fontWeight: 'bold' }}>~</span>
              <input 
                type="date" 
                style={{ ...inputStyle, padding: '8px 10px', width: '150px', fontSize: '14px' }} 
                value={revenueDateRange.end} 
                onChange={(e) => setRevenueDateRange({ ...revenueDateRange, end: e.target.value })} 
              />
              <button onClick={fetchRevenue} style={{ ...smallRegisterBtnStyle, background: '#64748B' }}>조회</button>
            </div>
          </div>

          {/* 수익 요약 카드 */}
          <div className="revenue-cards-container">
            <div style={{ ...revenueCardStyle, borderTop: '5px solid #007BFF' }}>
              <div style={revCardLabelStyle}>총 매출액</div>
              <div style={revCardValueStyle}>{revenueStats.total.toLocaleString()}원</div>
            </div>
            <div style={{ ...revenueCardStyle, borderTop: '5px solid #10B981' }}>
              <div style={revCardLabelStyle}>온라인 매출 (결제완료)</div>
              <div style={{ ...revCardValueStyle, color: '#10B981' }}>{revenueStats.online.toLocaleString()}원</div>
            </div>
            <div style={{ ...revenueCardStyle, borderTop: '5px solid #F59E0B' }}>
              <div style={revCardLabelStyle}>현장 판매 매출</div>
              <div style={{ ...revCardValueStyle, color: '#F59E0B' }}>{revenueStats.onsite.toLocaleString()}원</div>
            </div>
          </div>

          <div className="revenue-tables-container">
            {/* 온라인 내역 */}
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800', marginBottom: '15px', color: '#1E293B' }}>온라인 결제 완료 내역</h3>
              <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                <table className="responsive-table" style={{ borderSpacing: 0 }}>
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: '#F8FAFC' }}>
                    <tr>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', width: '100px' }}>일자</th>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', textAlign: 'left', width: '100px' }}>주문자</th>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', textAlign: 'left' }}>판매내용</th>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', textAlign: 'right', width: '100px' }}>금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.filter(o => o.status === 'completed' && o.created_at >= `${revenueDateRange.start}T00:00:00Z` && o.created_at <= `${revenueDateRange.end}T23:59:59Z`).length === 0 ? (
                      <tr><td colSpan="4" style={{ padding: '30px', textAlign: 'center', color: '#94A3B8' }}>내역이 없습니다.</td></tr>
                    ) : (
                      orders.filter(o => o.status === 'completed' && o.created_at >= `${revenueDateRange.start}T00:00:00Z` && o.created_at <= `${revenueDateRange.end}T23:59:59Z`).map(o => (
                        <tr key={o.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px' }} data-label="일자">{new Date(o.created_at).toLocaleDateString()}</td>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px', textAlign: 'left', fontWeight: 'bold' }} data-label="주문자">{o.buyer_name}</td>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px', textAlign: 'left' }} data-label="판매내용">
                            <div className="text-truncate" style={{ fontSize: '12px', color: '#64748B', maxWidth: '200px' }}>{getShortSummary(o.order_items, o.items_summary)}</div>
                          </td>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px', textAlign: 'right', fontWeight: 'bold' }} data-label="금액">{o.total_amount.toLocaleString()}원</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 현장 내역 */}
            <div style={{ flex: 1 }}>
              <h3 style={{ fontSize: '18px', fontWeight: '800', marginBottom: '15px', color: '#1E293B' }}>현장 판매 내역</h3>
              <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}>
                <table className="responsive-table" style={{ borderSpacing: 0 }}>
                  <thead style={{ position: 'sticky', top: 0, zIndex: 1, background: '#F8FAFC' }}>
                    <tr>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px' }}>일자</th>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', textAlign: 'left' }}>판매내용</th>
                      <th style={{ ...thStyle, fontSize: '13px', padding: '12px', textAlign: 'right' }}>금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    {onsiteSales.length === 0 ? (
                      <tr><td colSpan="3" style={{ padding: '30px', textAlign: 'center', color: '#94A3B8' }}>내역이 없습니다.</td></tr>
                    ) : (
                      onsiteSales.map(s => (
                        <tr key={s.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px' }} data-label="일자">{new Date(s.created_at).toLocaleDateString()}</td>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px', textAlign: 'left' }} data-label="판매내용">
                            <div style={{ fontWeight: 'bold' }}>{getShortSummary(s.sale_items, s.items_summary)}</div>
                          </td>
                          <td style={{ ...tdStyle, fontSize: '13px', padding: '10px', textAlign: 'right', fontWeight: 'bold' }} data-label="금액">{(s.total_amount || 0).toLocaleString()}원</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section style={{ 
          ...listSectionStyle, 
          display: 'flex', 
          gap: '30px', 
          padding: '25px', 
          height: 'calc(100vh - 280px)', /* Adjusted for header and tabs */
          overflow: 'hidden' 
        }} className="onsite-layout">
          {/* 상품 선택 영역 (좌측) */}
          <div style={{ flex: 2, display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 }}>
            <div style={{ ...sectionHeaderStyle, marginBottom: '15px', flexWrap: 'wrap', flexShrink: 0 }}>
              <h2 style={{ ...sectionTitleStyle, margin: 0, paddingRight: '10px' }}>판매 상품 선택</h2>
              <input 
                type="text" 
                placeholder="상품명 검색..." 
                style={{ ...inputStyle, width: '100%', maxWidth: '250px', padding: '10px 15px' }} 
                value={onsiteSearchQuery}
                onChange={(e) => setOnsiteSearchQuery(e.target.value)}
              />
            </div>
            <div className="onsite-grid" style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', 
              gap: '20px',
              flex: 1, 
              overflowY: 'auto', 
              padding: '10px 5px', 
              minHeight: 0, 
              alignContent: 'start' 
            }}>
              {filteredOnsiteProducts.map(product => (
                  <div 
                    key={product.id} 
                    className="onsite-product-card"
                    onClick={() => handleAddToOnsiteCart(product)}
                    style={{ 
                      ...onsiteProductCardStyle, 
                      opacity: product.inventory <= 0 ? 0.6 : 1,
                      cursor: product.inventory <= 0 ? 'not-allowed' : 'pointer',
                      width: '100%',
                      position: 'relative',
                      marginBottom: '10px'
                    }}
                  >
                  {/* 이미지 영역 (고정 높이) */}
                  <div style={{ height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC', padding: '15px' }}>
                    <img 
                      src={product.img || DEFAULT_IMG} 
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} 
                      alt={product.name} 
                    />
                  </div>
                  {/* 정보 영역 (고정 높이) */}
                  <div style={{ flex: 1, padding: '12px', display: 'flex', flexDirection: 'column', background: '#FFFFFF', borderTop: '1px solid #F1F5F9', minWidth: 0 }}>
                    <div className="onsite-product-name">
                      {product.name}
                    </div>
                    <div className="onsite-product-info-footer">
                      <div style={{ color: '#007BFF', fontWeight: '800', fontSize: '16px', whiteSpace: 'nowrap' }}>
                        {product.price.toLocaleString()}원
                      </div>
                      <div style={{ fontSize: '11px', color: product.inventory <= 5 ? '#EF4444' : '#64748B', fontWeight: '700', marginTop: '2px' }}>
                        재고: {product.inventory?.toLocaleString() || 0}개
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 결제 대기 리스트 (우측 사이드바 - 데스크탑 전용) */}
          <div className="onsite-cart-sidebar" style={{ flex: 1, background: '#F8FAFC', borderRadius: '15px', padding: '25px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0 }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: '800', display: 'flex', justifyContent: 'space-between', color: '#1E293B' }}>
              결제 리스트 <span>{onsiteCart.length}건</span>
            </h3>
            
            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0 }}>
              {onsiteCart.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94A3B8', marginTop: '50px' }}>상품을 선택해주세요.</div>
              ) : (
                onsiteCart.map(item => (
                  <div key={item.id} style={cartItemStyle}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1E293B' }}>{item.name}</div>
                      <div style={{ fontSize: '13px', color: '#64748B', fontWeight: '600' }}>{(item.price * item.quantity).toLocaleString()}원</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button onClick={() => handleUpdateOnsiteCartQty(item.id, item.quantity - 1)} style={qtyBtnStyle}>-</button>
                      <span style={{ fontWeight: 'bold', minWidth: '20px', textAlign: 'center', color: '#1E293B' }}>{item.quantity}</span>
                      <button onClick={() => handleAddToOnsiteCart(item)} style={qtyBtnStyle}>+</button>
                      <button onClick={() => handleRemoveFromOnsiteCart(item.id)} style={{ ...qtyBtnStyle, color: '#EF4444', marginLeft: '5px' }}>×</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ borderTop: '2px solid #E2E8F0', paddingTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#475569' }}>총 합계 금액</span>
                <span style={{ fontSize: '22px', fontWeight: '900', color: '#007BFF' }}>{totalOnsiteAmount.toLocaleString()}원</span>
              </div>
              <button 
                onClick={handleProcessOnsiteSale} 
                disabled={onsiteCart.length === 0 || loading}
                style={{ ...submitButtonStyle, width: '100%', padding: '18px', fontSize: '18px' }}
              >
                {loading ? '처리 중...' : '판매 처리 완료'}
              </button>
              <button 
                onClick={() => setOnsiteCart([])} 
                disabled={onsiteCart.length === 0}
                style={{ background: 'none', border: 'none', color: '#64748B', width: '100%', marginTop: '15px', cursor: 'pointer', fontSize: '14px', textDecoration: 'underline' }}
              >
                리스트 초기화
              </button>
            </div>
          </div>

          {/* 모바일 장바구니 플로팅 버튼 */}
          <button className="floating-cart-btn" style={{ display: 'none' }} onClick={() => setShowMobileCart(true)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            {onsiteCart.length > 0 && <span className="cart-badge">{onsiteCart.length}</span>}
          </button>

          {/* 모바일 장바구니 모달/오버레이 */}
          {showMobileCart && (
            <div className="mobile-cart-overlay" onClick={() => setShowMobileCart(false)}>
              <div className="mobile-cart-content" onClick={e => e.stopPropagation()}>
                <button className="close-cart-btn" onClick={() => setShowMobileCart(false)}></button>
                <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '20px', fontWeight: '800', display: 'flex', justifyContent: 'space-between', color: '#1E293B' }}>
                  결제 리스트 <span>{onsiteCart.length}건</span>
                </h3>
                
                <div style={{ flex: 1, overflowY: 'auto', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {onsiteCart.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#94A3B8', padding: '50px 0' }}>상품을 선택해주세요.</div>
                  ) : (
                    onsiteCart.map(item => (
                      <div key={item.id} style={cartItemStyle}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1E293B' }}>{item.name}</div>
                          <div style={{ fontSize: '13px', color: '#64748B', fontWeight: '600' }}>{(item.price * item.quantity).toLocaleString()}원</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button onClick={() => handleUpdateOnsiteCartQty(item.id, item.quantity - 1)} style={qtyBtnStyle}>-</button>
                          <span style={{ fontWeight: 'bold', minWidth: '20px', textAlign: 'center', color: '#1E293B' }}>{item.quantity}</span>
                          <button onClick={() => handleAddToOnsiteCart(item)} style={qtyBtnStyle}>+</button>
                          <button onClick={() => handleRemoveFromOnsiteCart(item.id)} style={{ ...qtyBtnStyle, color: '#EF4444', marginLeft: '5px' }}>×</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ borderTop: '2px solid #E2E8F0', paddingTop: '20px', marginBottom: 'env(safe-area-inset-bottom)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                    <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#475569' }}>총 합계 금액</span>
                    <span style={{ fontSize: '22px', fontWeight: '900', color: '#007BFF' }}>{totalOnsiteAmount.toLocaleString()}원</span>
                  </div>
                  <button 
                    onClick={() => {
                      setShowMobileCart(false);
                      handleProcessOnsiteSale();
                    }} 
                    disabled={onsiteCart.length === 0 || loading}
                    style={{ ...submitButtonStyle, width: '100%', padding: '18px', fontSize: '18px' }}
                  >
                    {loading ? '처리 중...' : '판매 처리 완료'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [staffAllowed, setStaffAllowed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signInError, setSignInError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let active = true;
    const checkStaff = async (nextSession) => {
      if (!nextSession) {
        if (active) setStaffAllowed(false);
        return;
      }
      const { data, error } = await supabase.rpc('is_staff');
      if (active) setStaffAllowed(!error && data === true);
    };

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!active) return;
      if (error) setSignInError('로그인 상태를 확인하지 못했습니다.');
      setSession(data.session);
      await checkStaff(data.session);
      if (active) setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      // Avoid making an Auth request inside the auth state callback.
      Promise.resolve().then(() => checkStaff(nextSession));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async (event) => {
    event.preventDefault();
    setSigningIn(true);
    setSignInError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setSignInError('이메일 또는 비밀번호를 확인해 주세요.');
    setSigningIn(false);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setStaffAllowed(false);
  };

  if (authLoading) return <main style={gatePageStyle}>로그인 상태를 확인하고 있습니다…</main>;
  if (!session) {
    return (
      <main style={gatePageStyle}>
        <form onSubmit={handleSignIn} style={gateCardStyle}>
          <strong style={{ fontSize: '22px', color: '#0F172A' }}>YJ WHALES 관리자 로그인</strong>
          <label style={gateLabelStyle}>이메일<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} style={gateInputStyle} /></label>
          <label style={gateLabelStyle}>비밀번호<input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} style={gateInputStyle} /></label>
          {signInError ? <span style={{ color: '#B42318', fontSize: '13px' }}>{signInError}</span> : null}
          <button disabled={signingIn} type="submit" style={gateButtonStyle}>{signingIn ? '로그인 중…' : '로그인'}</button>
        </form>
      </main>
    );
  }
  if (!staffAllowed) {
    return (
      <main style={gatePageStyle}>
        <div style={gateCardStyle}>
          <strong style={{ fontSize: '20px', color: '#0F172A' }}>직원 권한이 없습니다</strong>
          <span style={{ color: '#64748B', lineHeight: 1.6 }}>로그인 계정이 staff_users에 등록되어 있는지 확인해 주세요.</span>
          <button onClick={handleSignOut} style={gateButtonStyle}>로그아웃</button>
        </div>
      </main>
    );
  }
  return <><button onClick={handleSignOut} style={gateSignOutStyle}>로그아웃</button><AdminDashboard /></>;
}

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;
  return (
    <div style={paginationContainerStyle}>
      <button onClick={() => onPageChange(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} style={pageBtnStyle}>이전</button>
      <span style={pageInfoStyle}>{currentPage} / {totalPages}</span>
      <button onClick={() => onPageChange(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages} style={pageBtnStyle}>다음</button>
    </div>
  );
}

// Styles
const containerStyle = { width: '100%', minHeight: '100vh', padding: '40px 10px', fontFamily: '"Pretendard", -apple-system, sans-serif', color: '#334155', boxSizing: 'border-box', background: '#F8FAFC' };
const headerStyle = { textAlign: 'center', marginBottom: '40px' };
const titleStyle = { fontSize: '36px', fontWeight: '900', color: '#0F172A', margin: '0 0 10px 0' };
const subtitleStyle = { color: '#64748B', margin: '0 0 20px 0' };
const seedBtnStyle = { padding: '10px 20px', background: '#10B981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', marginBottom: '20px', whiteSpace: 'nowrap' };
const sectionTitleStyle = { fontSize: '24px', fontWeight: '800', marginBottom: '30px', color: '#1E293B', borderLeft: '5px solid #007BFF', paddingLeft: '15px' };
const formStyle = { display: 'flex', flexDirection: 'column', gap: '25px' };
const formGroupStyle = { display: 'flex', flexDirection: 'column', gap: '10px' };
const rowStyle = { display: 'flex', gap: '40px', flexWrap: 'nowrap' };
const labelStyle = { fontSize: '15px', fontWeight: '700', color: '#475569', whiteSpace: 'nowrap' };
const inputStyle = { padding: '14px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '16px', outline: 'none', width: '100%', boxSizing: 'border-box', background: '#FFFFFF' };
const buttonGroupStyle = { display: 'flex', gap: '15px', marginTop: '15px' };
const submitButtonStyle = { flex: 1, padding: '16px', background: '#007BFF', color: 'white', border: 'none', borderRadius: '10px', fontSize: '17px', fontWeight: '800', cursor: 'pointer', whiteSpace: 'nowrap' };
const cancelButtonStyle = { padding: '16px 30px', background: '#F1F5F9', color: '#475569', border: 'none', borderRadius: '10px', fontSize: '17px', fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap' };
const listSectionStyle = { background: '#FFFFFF', padding: '40px', borderRadius: '20px', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)', border: '1px solid #E2E8F0', width: '100%', boxSizing: 'border-box' };
const sectionHeaderStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', flexWrap: 'wrap', gap: '15px' };
const tableWrapperStyle = { overflowX: 'auto', marginTop: '20px', width: '100%' };
const tableStyle = { width: '100%', borderCollapse: 'separate', borderSpacing: '0 10px' };
const tableHeaderRowStyle = { background: '#F8FAFC' };
const thStyle = { textAlign: 'center', padding: '15px', fontSize: '15px', color: '#64748B', fontWeight: '700', borderBottom: '2px solid #E2E8F0', whiteSpace: 'nowrap' };
const trStyle = { background: '#FFFFFF' };
const tdStyle = { padding: '20px 15px', fontSize: '15px', verticalAlign: 'middle', borderBottom: '1px solid #F1F5F9', textAlign: 'center' };
const thumbnailStyle = { width: '80px', height: '80px', borderRadius: '12px', objectFit: 'contain', background: '#F8FAFC', border: '1px solid #E2E8F0' };
const statusBadgeStyle = (status) => {
  const styles = { on_sale: { bg: '#DCFCE7', color: '#166534' }, sold_out: { bg: '#FEE2E2', color: '#991B1B' }, hidden: { bg: '#F3F4F6', color: '#374151' } };
  const current = styles[status] || { bg: '#F1F5F9', color: '#475569' };
  return { background: current.bg, color: current.color, border: `2px solid ${current.color}` };
};
const editBtnStyle = { background: '#DBEAFE', border: '2px solid #3B82F6', color: '#1E40AF' };
const deleteBtnStyle = { background: '#FEE2E2', border: '2px solid #EF4444', color: '#B91C1C' };
const modalOverlayStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0, 0, 0, 0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 };
const modalContentStyle = { background: 'white', padding: '30px', borderRadius: '16px', width: '90%', maxWidth: '450px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const tabContainerStyle = { display: 'flex', gap: '10px', marginBottom: '30px', borderBottom: '2px solid #F1F5F9', paddingBottom: '10px' };
const tabStyle = { padding: '12px 24px', background: 'transparent', border: 'none', borderRadius: '8px', fontSize: '15px', fontWeight: '700', color: '#64748B', cursor: 'pointer' };
const activeTabStyle = { ...tabStyle, background: '#007BFF', color: 'white' };
const orderBadgeStyle = { background: '#EF4444', color: 'white', fontSize: '11px', padding: '2px 8px', borderRadius: '10px', marginLeft: '6px' };
const smallRegisterBtnStyle = { padding: '10px 20px', background: '#007BFF', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '800', fontSize: '14px', cursor: 'pointer', whiteSpace: 'nowrap' };
const newBadgeStyle = { position: 'absolute', top: '-5px', left: '-5px', background: '#52C41A', color: 'white', fontSize: '10px', padding: '2px 4px', borderRadius: '4px', fontWeight: 'bold' };
const emptyMsgStyle = { textAlign: 'center', padding: '50px', color: '#64748B' };
const orderNoStyle = { fontWeight: 'bold', fontSize: '13px', color: '#0A2540' };
const orderDateStyle = { fontSize: '11px', color: '#94A3B8' };
const orderNameStyle = { fontWeight: '800', fontSize: '15px' };
const depositorStyle = { fontSize: '13px', color: '#64748B', marginTop: '4px' };
const memberBadgeStyle = { background: '#EEF2FF', color: '#4F46E5', fontSize: '11px', padding: '3px 8px', borderRadius: '6px', fontWeight: 'bold', border: '1px solid #C7D2FE' };
const itemsSummaryStyle = { fontSize: '14px', fontWeight: '600', color: '#334155', whiteSpace: 'normal' };
const memoStyle = { fontSize: '12px', color: '#E11D48', marginTop: '8px', padding: '8px', background: '#FFF1F2', borderRadius: '6px', border: '1px solid #FDA4AF' };
const amountStyle = { ...tdStyle, fontWeight: '900', color: '#007BFF', fontSize: '16px', whiteSpace: 'nowrap' };
const statusSelectStyle = (status) => {
  const styles = { 
    completed: { bg: '#DCFCE7', color: '#166534' }, 
    pending: { bg: '#FEF3C7', color: '#92400E' }, 
    cancelled: { bg: '#FEE2E2', color: '#991B1B' } 
  };
  const current = styles[status] || { bg: '#F1F5F9', color: '#475569' };
  return { 
    padding: '8px 16px', 
    borderRadius: '30px', 
    fontSize: '13px', 
    fontWeight: '900', 
    background: current.bg, 
    color: current.color, 
    cursor: 'pointer', 
    outline: 'none', 
    border: `2px solid ${current.color}`,
    textAlign: 'center',
    appearance: 'none',
    width: '130px'
  };
};
const paginationContainerStyle = { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', marginTop: '30px' };
const pageBtnStyle = { padding: '8px 16px', background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: '600' };
const pageInfoStyle = { fontSize: '14px', fontWeight: '700', color: '#475569' };
const catRowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 15px', borderRadius: '8px', cursor: 'pointer', transition: 'all 0.2s' };
const catDelBtnStyle = { border: 'none', background: '#FEE2E2', color: '#EF4444', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' };

const onsiteProductCardStyle = { background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden', transition: 'transform 0.2s, box-shadow 0.2s', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' };
const onsiteThumbStyle = { width: '100%', height: '140px', objectFit: 'contain', background: '#F8FAFC', borderBottom: '1px solid #F1F5F9' };
const cartItemStyle = { background: '#FFFFFF', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #E2E8F0' };
const qtyBtnStyle = { width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', display: 'flex', justifyContent: 'center', alignItems: 'center' };

const revenueCardStyle = { flex: 1, background: '#FFFFFF', padding: '25px', borderRadius: '15px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '10px' };
const revCardLabelStyle = { fontSize: '15px', fontWeight: '700', color: '#64748B' };
const revCardValueStyle = { fontSize: '28px', fontWeight: '900', color: '#0F172A' };
const gatePageStyle = { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', boxSizing: 'border-box', background: '#F8FAFC', fontFamily: '"Pretendard", -apple-system, sans-serif' };
const gateCardStyle = { width: 'min(100%, 380px)', display: 'flex', flexDirection: 'column', gap: '18px', padding: '30px', border: '1px solid #E2E8F0', borderRadius: '16px', background: '#FFFFFF', boxShadow: '0 8px 30px rgba(15, 23, 42, 0.06)' };
const gateLabelStyle = { display: 'flex', flexDirection: 'column', gap: '8px', color: '#475569', fontSize: '13px', fontWeight: '700' };
const gateInputStyle = { boxSizing: 'border-box', width: '100%', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '12px', fontSize: '15px' };
const gateButtonStyle = { border: 0, borderRadius: '8px', padding: '13px', background: '#007BFF', color: '#FFFFFF', fontWeight: '800', fontSize: '14px', cursor: 'pointer' };
const gateSignOutStyle = { position: 'fixed', top: '12px', right: '12px', zIndex: 1000, border: '1px solid #CBD5E1', borderRadius: '8px', padding: '9px 12px', background: '#FFFFFF', color: '#334155', fontWeight: '700', cursor: 'pointer' };

export default App;
