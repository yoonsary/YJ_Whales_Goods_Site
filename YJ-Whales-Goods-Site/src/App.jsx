import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Store from './pages/Store';
import Checkout from './pages/Order'; // 기존 Order를 Checkout으로 사용
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Inquiry from './pages/Inquiry';
import Legal from './pages/Legal';
import Modal from './components/Modal';
import { supabase } from './supabase';
import { PRODUCTS as STATIC_PRODUCTS } from './data/products';

function App() {
  // 현재 URL 경로를 파싱하여 초기 페이지 설정
  const getInitialPage = () => {
    const path = window.location.pathname.replace('/', '');
    return path || 'home';
  };

  const [page, setPage] = useState(getInitialPage); 
  
  // 장바구니 상태 초기화 (localStorage에서 불러오기)
  const [cart, setCart] = useState(() => {
    const savedCart = localStorage.getItem('yjwhales_cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });

  const [user, setUser] = useState(null);    
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSupabaseConfigured, setIsSupabaseConfigured] = useState(true);

  // 장바구니 변경 시 localStorage 저장
  useEffect(() => {
    localStorage.setItem('yjwhales_cart', JSON.stringify(cart));
  }, [cart]);

  // 모달 상태 관리
  const [modal, setModal] = useState({ 
    isOpen: false, 
    message: '', 
    title: '알림', 
    type: 'alert',
    onConfirm: null 
  });

  const showAlert = (message, title = '알림') => {
    setModal({ isOpen: true, message, title, type: 'alert', onConfirm: null });
  };

  const showConfirm = (message, onConfirm, title = '확인') => {
    setModal({ isOpen: true, message, title, type: 'confirm', onConfirm });
  };

  const closeAlert = () => {
    setModal({ ...modal, isOpen: false });
  };

  useEffect(() => {
    // 세션 정보 가져오기 및 인증 상태 변경 감지
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUser(session.user);
      }
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user);
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const checkConfig = () => {
      return supabase.supabaseUrl !== 'YOUR_SUPABASE_URL' && supabase.supabaseUrl !== '';
    };

    const fetchProducts = async () => {
      if (!checkConfig()) {
        console.warn("Supabase 설정이 되지 않았습니다. 로컬 데이터를 사용합니다.");
        setIsSupabaseConfigured(false);
        setProducts(STATIC_PRODUCTS);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('products')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        
        if (!data || data.length === 0) {
          setProducts(STATIC_PRODUCTS);
        } else {
          setProducts(data);
        }
      } catch (error) {
        console.error("Error fetching products: ", error);
        setProducts(STATIC_PRODUCTS);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    const handlePopState = (event) => {
      if (event.state && event.state.page) {
        setPage(event.state.page);
      } else {
        setPage('home');
      }
    };
    
    // 인증 토큰이 포함된 해시(#) 정보를 보존하기 위해 현재 URL 전체를 유지하도록 수정
    const currentFullUrl = window.location.pathname + window.location.search + window.location.hash;
    window.history.replaceState({ page: page }, '', currentFullUrl);
    
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (newPage) => {
    if (page === newPage) return;
    setPage(newPage);
    window.history.pushState({ page: newPage }, '', newPage === 'home' ? '/' : `/${newPage}`);
    window.scrollTo(0, 0);
  };

  const handleLogin = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          scopes: 'identify email',
          redirectTo: window.location.origin
        }
      });
      if (error) throw error;
    } catch (error) {
      console.error('Error logging in:', error);
      showAlert('로그인에 실패했습니다.');
    }
  };

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      showAlert('로그아웃 되었습니다.');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  // 토스트 상태 관리
  const [toast, setToast] = useState({ isVisible: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ isVisible: true, message, type });
    setTimeout(() => {
      setToast({ isVisible: false, message: '', type: 'success' });
    }, 3000);
  };

  const addToCart = (product, delta = 1) => {
    const maxPerProduct = Math.min(3, product.inventory ?? 3);
    // 재고 체크
    const isSoldOut = product.status === 'sold_out' || (product.inventory !== undefined && product.inventory <= 0);
    
    if (isSoldOut && delta > 0) {
      showToast('재고가 없는 상품입니다.', 'error');
      return;
    }

    const existingIndex = cart.findIndex(item => item.product.id === product.id);
    
    if (existingIndex > -1) {
      const newCart = [...cart];
      const newQuantity = newCart[existingIndex].quantity + delta;

      if (delta > 0 && newQuantity > maxPerProduct) {
        showToast(`상품별 최대 ${maxPerProduct}개까지 구매할 수 있습니다.`, 'error');
        return;
      }
      
      // 재고 수량보다 많이 담지 못하게 체크
      if (delta > 0 && product.inventory !== undefined && newQuantity > product.inventory) {
        showToast(`최대 재고(${product.inventory}개)까지만 담을 수 있습니다.`, 'error');
        return;
      }

      // 수량이 0 이하면 제거
      if (newQuantity <= 0) {
        newCart.splice(existingIndex, 1);
      } else {
        newCart[existingIndex].quantity = newQuantity;
      }
      setCart(newCart);
    } else {
      if (delta > 0) {
        if (delta > maxPerProduct) {
          showToast(`상품별 최대 ${maxPerProduct}개까지 구매할 수 있습니다.`, 'error');
          return;
        }
        // 처음 담을 때도 재고 체크
        if (product.inventory !== undefined && delta > product.inventory) {
          showToast(`최대 재고(${product.inventory}개)까지만 담을 수 있습니다.`, 'error');
          return;
        }
        setCart([...cart, { product, quantity: delta }]);
      }
    }

    if (delta > 0) {
      showToast('상품이 장바구니에 담겼습니다!');
    }
  };

  const clearCart = () => setCart([]);

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.product.id !== productId));
  };

  const renderPage = () => {
    if (loading) return <div style={{ textAlign: 'center', padding: '100px' }}>로딩 중...</div>;

    if (page === 'home') return <Home setPage={navigateTo} products={products} addToCart={addToCart} showAlert={showAlert} />;
    if (page === 'store') return <Store setPage={navigateTo} products={products} addToCart={addToCart} showAlert={showAlert} />;
    if (page === 'cart') return <Cart cart={cart} setPage={navigateTo} addToCart={addToCart} removeFromCart={removeFromCart} showAlert={showAlert} showConfirm={showConfirm} />;
    if (page === 'checkout') return <Checkout cart={cart} clearCart={clearCart} setPage={navigateTo} user={user} showAlert={showAlert} />;
    if (page === 'inquiry') return <Inquiry user={user} showAlert={showAlert} />;
    if (page === 'terms') return <Legal type="terms" />;
    if (page === 'privacy') return <Legal type="privacy" />;
    
    if (page.startsWith('product/')) {
      const productId = page.split('/')[1];
      const product = products.find(p => String(p.id) === String(productId));
      if (product) {
        return <ProductDetail product={product} addToCart={addToCart} setPage={navigateTo} showAlert={showAlert} />;
      }
    }

    return <Home setPage={navigateTo} />;
  };

  return (
    <div className="app-container">
      {!isSupabaseConfigured && (
        <div style={{ background: '#FFFBEB', color: '#92400E', padding: '10px', textAlign: 'center', fontSize: '14px', borderBottom: '1px solid #FDE68A' }}>
          ⚠️ Supabase 설정이 되지 않았습니다. 현재 로컬 데이터를 표시 중입니다. (src/supabase.js를 수정해주세요)
        </div>
      )}
      <Navbar 
        setPage={navigateTo} 
        cartCount={cart.reduce((acc, item) => acc + item.quantity, 0)} 
        user={user} 
        onLogin={handleLogin} 
        onLogout={handleLogout} 
      />

      <main style={{ minHeight: '80vh' }}>
        {renderPage()}
      </main>

      <Footer setPage={navigateTo} />

      <Modal 
        isOpen={modal.isOpen} 
        message={modal.message} 
        title={modal.title} 
        type={modal.type}
        onConfirm={modal.onConfirm}
        onClose={closeAlert} 
      />

      {/* 토스트 알림 (중앙 배치 + 애니메이션) */}
      {toast.isVisible && (
        <div style={toastContainerStyle}>
          <style>{toastKeyframes}</style>
          <div style={{
            ...toastContentStyle,
            background: toast.type === 'error' ? '#EF4444' : '#10B981'
          }}>
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}

// 스타일 정의
const toastContainerStyle = {
  position: 'fixed',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  zIndex: 9999,
  pointerEvents: 'none',
};

const toastContentStyle = {
  background: '#10B981',
  color: 'white',
  padding: '12px 24px', 
  borderRadius: '8px',
  fontSize: '15px', 
  fontWeight: '800',
  boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
  textAlign: 'center',
  whiteSpace: 'nowrap',
  animation: 'toastFadeInOut 3s ease-in-out forwards',
};

const toastKeyframes = `
  @keyframes toastFadeInOut {
    0% { opacity: 0; transform: scale(0.9); }
    10% { opacity: 1; transform: scale(1); }
    90% { opacity: 1; transform: scale(1); }
    100% { opacity: 0; transform: scale(0.95); }
  }
`;

export default App;

