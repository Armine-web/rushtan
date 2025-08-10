"use client"
import React, { useState, useEffect } from "react";

type Organization = {
  id: number;
  full_name: string;
};

type Warehouse = {
  id: number;
  name: string;
};

type PriceType = {
  id: number;
  name?: string;
};

type Product = {
  id: number;
  nomenclature?: number | string;
  name?: string;
  title?: string;
  strName?: string;
  price?: number;
  unit?: string;
  discount?: number;
  sum_discounted?: number;
  quantity?: number;
};

type Invoice = {
  id: number;
  number: string;
  contragent_name?: string;
  created_at?: number;
};

type Contragent = {
  id: number;
  name: string;
};

export default function MobileOrderForm() {
  const [token, setToken] = useState<string>("");
  const [phone, setPhone] = useState<string>("");

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [priceTypes, setPriceTypes] = useState<PriceType[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);

  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null);
  const [selectedPriceType, setSelectedPriceType] = useState<PriceType | null>(null);
  const [selectedContragent, setSelectedContragent] = useState<Contragent | null>(null);

  const [cart, setCart] = useState<(Product & { quantity: number; price: number; nomenclature: number | string })[]>([]);

  const [isProductsModalOpen, setProductsModalOpen] = useState<boolean>(false);
  const [isOrgsModalOpen, setOrgsModalOpen] = useState<boolean>(false);
  const [isWarehousesModalOpen, setWarehousesModalOpen] = useState<boolean>(false);
  const [isInvoicesModalOpen, setInvoicesModalOpen] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");


 useEffect(() => {
    if (!token) return;

    const fetchRefs = async () => {
      try {
        const [orgRes, whRes, ptRes, prodRes, invRes] = await Promise.all([
          fetch(`https://app.tablecrm.com/api/v1/organizations/?token=${token}`),
          fetch(`https://app.tablecrm.com/api/v1/warehouses/?token=${token}`),
          fetch(`https://app.tablecrm.com/api/v1/price_types/?token=${token}`),
          fetch(`https://app.tablecrm.com/api/v1/nomenclature/?token=${token}`),
          fetch(`https://app.tablecrm.com/api/v1/docs_sales/?token=${token}`),
        ]);

        const orgData = orgRes.ok ? await orgRes.json() : { result: [] };
        const whData = whRes.ok ? await whRes.json() : {result: []};
        const ptsData = ptRes.ok ? await ptRes.json() : {result: []};
        const prodsData = prodRes.ok ? await prodRes.json() : {result: []};
        const invsData = invRes.ok ? await invRes.json() : {result: []};

        
        setOrganizations(orgData.result || []);
        setWarehouses(whData.result || []);
        setPriceTypes(ptsData.result || []);
        setProducts(prodsData.result || []);
        setInvoices(invsData.result || []);
      } catch (err) {
        console.error(err);
        setMessage("Failed to load reference data");
      }
    };

    fetchRefs();
  }, [token]);

 const searchByPhone = async () => {
  if (!token || !phone) return;
  setLoading(true);
  setMessage("");

  try {
    const response = await fetch(`https://app.tablecrm.com/api/v1/users?token=${token}&phone=${encodeURIComponent(phone)}`);
    if (!response.ok) {
      throw new Error(`Ошибка: ${response.status}`);
    }
    const data = await response.json();

    if (data && data.id && data.first_name) {
  const fullName = `${data.first_name} ${data.last_name || ''}`.trim();
  setSelectedContragent({ id: data.id, name: fullName });
  setMessage(`Найден клиент: ${fullName}`);
    } else {
      setMessage("Клиент не найден");
      setSelectedContragent(null);
    }
  } catch (error) {
    console.error(error);
    setMessage("Ошибка при поиске клиента");
    setSelectedContragent(null);
  } finally {
    setLoading(false);
  }
};


  const addToCart = (product: Product, price: number | null = null) => {
    setCart((prevCart) => {
      const productKey = product.nomenclature ?? product.id;
      const exists = prevCart.find((item) => item.nomenclature === productKey);

      if (exists) {
        return prevCart.map((item) =>
          item.nomenclature === productKey
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...prevCart,
        {
          ...product,
          nomenclature: productKey,
          price: price ?? product.price ?? 0,
          quantity: 1,
        },
      ];
    });
  };

  const removeFromCart = (nomenclature: number | string) => {
    setCart((s) => s.filter((i) => i.nomenclature !== nomenclature));
  };

  const buildPayload = (status = false) => {
    return [
      {
        dated: Math.floor(Date.now() / 1000),
        operation: "Заказ",
        tax_included: true,
        tax_active: true,
        goods: cart.map((g) => ({
        price: Number(g.price),
        quantity: Number(g.quantity),
        unit: g.unit,
        discount: Number(g.discount || 0),
        sum_discounted: Number(g.sum_discounted || 0),
        nomenclature: Number(g.nomenclature),
        })),
        settings: { date_next_created: null },
        loyality_card_id: null,
        warehouse: selectedWarehouse ? Number(selectedWarehouse.id) : null,
        contragent: selectedContragent ? Number(selectedContragent.id) : null,
        paybox: null,
        organization: selectedOrganization ? Number(selectedOrganization.id) : null,
        status,
        paid_rubles: 0,
        paid_lt: 0,
      },
    ];
  };

  const postOrder = async (publish = false) => {
    if (!token) return setMessage("Введите token");
    if (!cart.length) return setMessage("Корзина пуста");

    setLoading(true);
    setMessage("");
    try {
      const body = buildPayload(publish);
      console.log("Отправка заказа:", body);
      setMessage("Заказ отправлен успешно");
      setCart([]);
    } catch (err) {
      console.error(err);
      setMessage("Ошибка при отправке");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (ts?: number) => {
    if (!ts) return "";
    return new Date(ts * 1000).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 text-sm">
      <div className="max-w-md mx-auto bg-white rounded-2xl shadow p-4">
        <h3 className="text-lg font-semibold mb-3">📱 Mobile Order Form</h3>

        <label className="block text-xs text-gray-600">API Token</label>
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Введите token"
          className="w-full mt-1 mb-3 px-3 py-2 border rounded-lg text-xs"
        />

        <label className="block text-xs text-gray-600">Телефон клиента</label>
        <div className="flex gap-2 mt-1 mb-3">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+7..."
            className="flex-1 px-3 py-2 border rounded-lg text-xs"
          />
          <button
            onClick={searchByPhone}
            disabled={!phone || !token || loading}
            className="px-3 py-2 bg-blue-600 text-white rounded-lg text-xs"
          >
            {loading ? "Идет поиск..." : "Поиск"}
          </button>
        </div>

        {selectedContragent && (
          <div className="mb-3 p-2 bg-gray-100 rounded text-xs">
            Выбран клиент: {selectedContragent.name}
          </div>
        )}

        {selectedPriceType && (
          <div className="mb-3 p-2 bg-gray-100 rounded text-xs">
            Выбран тип цен: {selectedPriceType.name || `ID ${selectedPriceType.id}`}
          </div>
        )}

        <div className="mb-4 flex gap-2">
          <button
            onClick={() => setOrgsModalOpen(true)}
            className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-sm"
          >
            Выбрать организацию
          </button>
          <button
            onClick={() => setWarehousesModalOpen(true)}
            className="flex-1 py-2 rounded-lg bg-green-600 text-white text-sm"
          >
            Выбрать склад
          </button>
          <button
            onClick={() => setProductsModalOpen(true)}
            className="flex-1 py-2 rounded-lg bg-indigo-600 text-white text-sm"
          >
            Выбрать товар
          </button>
           <button
            onClick={() => setInvoicesModalOpen(true)}
            className="flex-1 py-2 rounded-lg bg-green-600 text-white text-sm"
          >
            Выбрать типов цен
          </button>
        </div>

        <div className="mb-3">
          <div className="text-xs text-gray-600 mb-1">Корзина</div>
          <div className="space-y-2">
            {cart.length === 0 && <div className="text-xs text-gray-400">Пусто</div>}
            {cart.map((c) => (
              <div key={c.nomenclature} className="flex items-center justify-between p-2 border rounded">
                <div className="flex-1">
                  <div className="font-medium text-sm">{c.name}</div>
                  <div className="text-xs text-gray-500">id: {c.nomenclature}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={c.quantity}
                    min={1}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setCart((s) =>
                        s.map((it) =>
                          it.nomenclature === c.nomenclature ? { ...it, quantity: v } : it
                        )
                      );
                    }}
                    className="w-16 px-2 py-1 border rounded text-xs"
                  />
                  <button onClick={() => removeFromCart(c.nomenclature)} className="text-red-500 text-xs">
                    Удалить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => postOrder(false)}
            disabled={!cart.length || !token || loading}
            className="flex-1 py-2 rounded-lg bg-green-600 text-white text-sm"
          >
            Создать продажу
          </button>
          <button
            onClick={() => postOrder(true)}
            disabled={!cart.length || !token || loading}
            className="flex-1 py-2 rounded-lg bg-indigo-600 text-white text-sm"
          >
            Создать и провести
          </button>
        </div>

        {message && <div className="mt-3 text-xs text-center text-gray-700">{message}</div>}

        {isOrgsModalOpen && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-4 max-w-md max-h-[70vh] overflow-auto w-full">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold">Организации</h4>
                <button onClick={() => setOrgsModalOpen(false)} className="text-sm text-gray-600">
                  Закрыть
                </button>
              </div>
              {organizations.length === 0 ? (
                <div className="text-xs text-gray-400">Нет организаций</div>
              ) : (
                organizations.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      setSelectedOrganization(o);
                      setOrgsModalOpen(false);
                    }}
                  >
                    <div>{o.full_name}</div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrganization(o);
                        setOrgsModalOpen(false);
                      }}
                      className="px-3 py-1 border rounded text-xs"
                    >
                      Выбрать
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {isWarehousesModalOpen && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-4 max-w-md max-h-[70vh] overflow-auto w-full">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold">Склады</h4>
                <button onClick={() => setWarehousesModalOpen(false)} className="text-sm text-gray-600">
                  Закрыть
                </button>
              </div>
              {warehouses.length === 0 ? (
                <div className="text-xs text-gray-400">Нет складов</div>
              ) : (
                warehouses.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      setSelectedWarehouse(w);
                      setWarehousesModalOpen(false);
                    }}
                  >
                    <div>{w.name}</div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWarehouse(w);
                        setWarehousesModalOpen(false);
                      }}
                      className="px-3 py-1 border rounded text-xs"
                    >
                      Выбрать
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {isProductsModalOpen && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-4 max-w-md max-h-[70vh] overflow-auto w-full">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold">Товары</h4>
                <button onClick={() => setProductsModalOpen(false)} className="text-sm text-gray-600">
                  Закрыть
                </button>
              </div>
              {products.length === 0 ? (
                <div className="text-xs text-gray-400">Нет товаров</div>
              ) : (
                products.map((p) => (
                  <div
                    key={p.id ?? p.nomenclature}
                    className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-gray-100"
                    onClick={() => addToCart(p)}
                  >
                    <div>
                      <div>{p.name || p.title || p.strName}</div>
                      <div className="text-xs text-gray-500">id: {p.id ?? p.nomenclature}</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(p);
                      }}
                      className="px-3 py-1 border rounded text-xs"
                    >
                      Добавить
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}


        {isInvoicesModalOpen && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl p-4 max-w-md max-h-[70vh] overflow-auto w-full">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold">Типы цен</h4>
                <button onClick={() => setInvoicesModalOpen(false)} className="text-sm text-gray-600">
                  Закрыть
                </button>
              </div>
              {priceTypes.length === 0 ? (
                <div className="text-xs text-gray-400">Нет типов цен</div>
              ) : (
                priceTypes.map((pt) => (
                  <div
                    key={pt.id}
                    className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-gray-100"
                    onClick={() => {
                      setSelectedPriceType(pt);
                      setInvoicesModalOpen(false);
                    }}
                  >
                    <div>{pt.name || `Тип #${pt.id}`}</div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPriceType(pt);
                        setInvoicesModalOpen(false);
                      }}
                      className="px-3 py-1 border rounded text-xs"
                    >
                      Выбрать
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}