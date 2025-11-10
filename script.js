document.addEventListener('DOMContentLoaded', () => {
    // =================================================================
    // ▼▼▼▼▼ 1. 이 부분에 본인의 Firebase 구성 코드를 정확히 붙여넣어 주세요. ▼▼▼▼▼
    const firebaseConfig = {
        apiKey: "AIzaSy... (본인 코드로 붙여넣기)",
        authDomain: "mybusiness-970ac.firebaseapp.com",
        projectId: "mybusiness-970ac",
        storageBucket: "mybusiness-970ac.appspot.com",
        messagingSenderId: "170564070101",
        appId: "1:1705... (본인 코드로 붙여넣기)"
    };
    // ▲▲▲▲▲ 여기까지 ▲▲▲▲▲
    // =================================================================

    // Firebase 앱 초기화 및 Firestore 서비스 사용 선언
    try {
        firebase.initializeApp(firebaseConfig);
    } catch(e) {
        console.error("Firebase 초기화 오류. firebaseConfig 값을 확인하세요.", e);
        alert("Firebase 초기화에 실패했습니다. F12를 눌러 콘솔을 확인하세요.");
    }
    const db = firebase.firestore();
    const transactionsCollection = db.collection('transactions');

    // --- 상태 변수 ---
    let transactions = [];
    let viewDate = new Date(); // 월간/주간 기준이 되는 날짜

    // --- DOM 요소 ---
    const addBtn = document.getElementById('add-btn');
    const transactionList = document.getElementById('transaction-list');
    const prevMonthBtn = document.getElementById('prev-month-btn');
    const nextMonthBtn = document.getElementById('next-month-btn');
    const dailyDatePicker = document.getElementById('daily-date-picker'); // [추가됨]

    // --- 이벤트 리스너 연결 ---
    prevMonthBtn.addEventListener('click', () => { viewDate.setMonth(viewDate.getMonth() - 1); renderAll(); });
    nextMonthBtn.addEventListener('click', () => { viewDate.setMonth(viewDate.getMonth() + 1); renderAll(); });
    addBtn.addEventListener('click', addTransaction);
    transactionList.addEventListener('click', handleListClick);
    dailyDatePicker.addEventListener('change', renderSummary); // [추가됨] 날짜 변경 시 요약 다시 계산

    // --- 핵심 함수 ---
    function renderAll() {
        renderDateDisplay();
        renderSummary();
        renderTransactionList();
    }

    // [CREATE] Firestore에 새 거래내역 추가
    async function addTransaction() {
        // (이전과 동일)
        const team = document.getElementById('team').value;
        const purchasePrice = parseFloat(document.getElementById('purchase-price').value) || 0;
        const additionalCost = parseFloat(document.getElementById('additional-cost').value) || 0;
        const memo = document.getElementById('memo').value;
        if (team === '' || purchasePrice <= 0) {
            alert('팀과 구매 가격은 필수입니다.');
            return;
        }
        const newTransaction = {
            purchaseDate: new Date().toISOString(),
            team, purchasePrice, additionalCost, memo,
            sellingPrice: null, profit: null, status: 'forsale', soldDate: null, commission: false
        };
        try {
            await transactionsCollection.add(newTransaction);
            await fetchData();
            clearInputs();
        } catch (error) { console.error("데이터 추가 오류: ", error); }
    }

    // [READ] Firestore에서 모든 데이터 불러오기
    async function fetchData() {
        try {
            const snapshot = await transactionsCollection.orderBy("purchaseDate", "desc").get();
            transactions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            // [추가됨] 오늘 날짜로 Date Picker 기본값 설정
            dailyDatePicker.value = new Date().toISOString().split('T')[0];
            renderAll();
        } catch (error) { console.error("데이터 로딩 오류: ", error); }
    }

    // [UPDATE] 거래내역 수정
    async function updateTransaction(id, updatedData) {
        // (이전과 동일)
        try {
            await transactionsCollection.doc(id).update(updatedData);
            await fetchData();
        } catch (error) { console.error("데이터 업데이트 오류: ", error); }
    }

    // [DELETE] Firestore에서 거래내역 삭제
    async function deleteTransaction(id) {
        // (이전과 동일)
        try {
            await transactionsCollection.doc(id).delete();
            await fetchData();
        } catch (error) { console.error("데이터 삭제 오류: ", error); }
    }

    // 모든 버튼 클릭 이벤트를 위임받아 처리
    function handleListClick(e) {
        // (이전과 동일)
        const target = e.target;
        const id = target.dataset.id;
        if (!id) return;
        const transaction = transactions.find(t => t.id === id);
        if (!transaction) return;
        const row = target.closest('tr');
        if (target.classList.contains('delete-btn')) {
            if (confirm('정말로 이 항목을 삭제하시겠습니까?')) { deleteTransaction(id); }
        } else if (target.classList.contains('sell-btn')) {
            const sellingPrice = parseFloat(row.querySelector('.selling-price-input').value) || 0;
            const applyCommission = row.querySelector('.commission-checkbox').checked;
            if (sellingPrice > 0) {
                const totalCost = transaction.purchasePrice + transaction.additionalCost;
                const finalSellingPrice = applyCommission ? sellingPrice * 0.95 : sellingPrice;
                const profit = Math.round(finalSellingPrice - totalCost);
                updateTransaction(id, {
                    status: 'sold', sellingPrice: sellingPrice, commission: applyCommission,
                    soldDate: new Date().toISOString(), profit: profit
                });
            } else { alert('유효한 판매 가격을 입력하세요.'); }
        } else if (target.classList.contains('edit-btn')) {
            transaction.isEditing = true;
            renderTransactionList();
        } else if (target.classList.contains('cancel-btn')) {
            delete transaction.isEditing;
            renderTransactionList();
        } else if (target.classList.contains('save-btn')) {
            const updatedData = {
                soldDate: new Date(row.querySelector('[data-field="soldDate"]').value).toISOString(),
                purchasePrice: parseFloat(row.querySelector('[data-field="purchasePrice"]').value) || 0,
                additionalCost: parseFloat(row.querySelector('[data-field="additionalCost"]').value) || 0,
                sellingPrice: parseFloat(row.querySelector('[data-field="sellingPrice"]').value) || 0,
            };
            const totalCost = updatedData.purchasePrice + updatedData.additionalCost;
            const finalSellingPrice = transaction.commission ? updatedData.sellingPrice * 0.95 : updatedData.sellingPrice;
            updatedData.profit = Math.round(finalSellingPrice - totalCost);
            delete transaction.isEditing;
            updateTransaction(id, updatedData);
        }
    }
    
    // --- 화면 렌더링 및 헬퍼 함수 ---
    function clearInputs() {
        // (이전과 동일)
        document.getElementById('team').value = '';
        document.getElementById('purchase-price').value = '';
        document.getElementById('additional-cost').value = '';
        document.getElementById('memo').value = '';
    }

    function renderTransactionList() {
        // (이전과 동일)
        transactionList.innerHTML = '';
        transactions.forEach(t => {
            const row = document.createElement('tr');
            if (t.status === 'sold') row.classList.add('sold-row');
            row.innerHTML = t.isEditing ? getEditRowHtml(t) : getDisplayRowHtml(t);
            transactionList.appendChild(row);
        });
    }
    
    function getDisplayRowHtml(t) {
        // (이전과 동일)
        const totalPurchaseCost = t.purchasePrice + t.additionalCost;
        if (t.status === 'sold') {
            const commissionText = t.commission ? " (수수료 5%)" : "";
            const profitClass = t.profit >= 0 ? 'profit' : 'loss';
            return `
                <td>${new Date(t.soldDate).toLocaleDateString()}</td>
                <td>${t.team}</td>
                <td>${totalPurchaseCost.toLocaleString()} 원</td>
                <td>${t.sellingPrice.toLocaleString()} 원${commissionText}</td>
                <td><span class="${profitClass}">${t.profit.toLocaleString()} 원</span></td>
                <td class="management-cell">
                    <button class="edit-btn" data-id="${t.id}">수정</button>
                    <button class="delete-btn" data-id="${t.id}">삭제</button>
                </td>`;
        } else {
            const bepCommission = Math.ceil((totalPurchaseCost / 0.95));
            return `
                <td>-</td>
                <td>${t.team}</td>
                <td>${totalPurchaseCost.toLocaleString()} 원</td>
                <td>
                    <input type="number" class="selling-price-input" placeholder="판매가 입력">
                    <span class="bep-info">일반: ${totalPurchaseCost.toLocaleString()} 원<br><strong>수수료: ${bepCommission.toLocaleString()} 원</strong></span>
                </td>
                <td><span class="status-badge">판매 중</span></td>
                <td class="management-cell">
                    <div class="sell-action">
                        <button class="sell-btn" data-id="${t.id}">판매</button>
                        <input type="checkbox" id="commission-${t.id}" class="commission-checkbox" data-id="${t.id}">
                        <label for="commission-${t.id}" class="commission-label">수수료</label>
                    </div>
                    <button class="delete-btn" data-id="${t.id}">삭제</button>
                </td>`;
        }
    }

    function getEditRowHtml(t) {
        // (이전과 동일)
        const soldDateForInput = new Date(t.soldDate).toISOString().split('T')[0];
        return `
            <td><input type="date" class="edit-date-input" value="${soldDateForInput}" data-field="soldDate"></td>
            <td>${t.team}</td>
            <td>
                <input type="number" class="edit-input" value="${t.purchasePrice}" data-field="purchasePrice" placeholder="구매가"><br>
                <input type="number" class="edit-input" value="${t.additionalCost}" data-field="additionalCost" placeholder="추가비용">
            </td>
            <td><input type="number" class="edit-input" value="${t.sellingPrice}" data-field="sellingPrice"></td>
            <td>-</td>
            <td class="management-cell">
                <button class="save-btn" data-id="${t.id}">저장</button>
                <button class="cancel-btn" data-id="${t.id}">취소</button>
            </td>`;
    }
    
    function renderDateDisplay() {
        // (이전과 동일)
        document.getElementById('current-month-display').textContent = `${viewDate.getFullYear()}년 ${viewDate.getMonth() + 1}월`;
    }

    // **[수정됨]** 일일 수익 계산 로직 추가
    function renderSummary() {
        const soldTransactions = transactions.filter(t => t.status === 'sold');
        
        // --- 1. 일일 수익 계산 ---
        const selectedDateStr = dailyDatePicker.value;
        if (selectedDateStr) {
            const selectedDate = new Date(selectedDateStr);
            const dayStart = new Date(selectedDate).setHours(0, 0, 0, 0);
            const dayEnd = new Date(selectedDate).setHours(23, 59, 59, 999);
            
            let dailyProfit = 0;
            soldTransactions.forEach(t => {
                const soldDate = new Date(t.soldDate).getTime();
                if (soldDate >= dayStart && soldDate <= dayEnd) {
                    dailyProfit += t.profit;
                }
            });
            document.getElementById('daily-profit').textContent = `${dailyProfit.toLocaleString()} 원`;
        }

        // --- 2. 월간 수익 계산 ---
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        let monthlyProfit = 0;
        soldTransactions.forEach(t => {
            const soldDate = new Date(t.soldDate);
            if (soldDate.getFullYear() === year && soldDate.getMonth() === month) {
                monthlyProfit += t.profit;
            }
        });
        document.getElementById('monthly-profit').textContent = `${monthlyProfit.toLocaleString()} 원`;

        // --- 3. 주간 수익 계산 ---
        const weeklySummaryContainer = document.getElementById('weekly-summary');
        weeklySummaryContainer.innerHTML = '';
        const weeks = getWeeksOfMonth(year, month);
        const today = new Date();
        weeks.forEach((week, index) => {
            let weeklyProfit = 0;
            soldTransactions.forEach(t => {
                const soldDate = new Date(t.soldDate);
                if (soldDate >= week.start && soldDate <= week.end) {
                    weeklyProfit += t.profit;
                }
            });
            const item = document.createElement('div');
            item.className = 'weekly-summary-item';
            if (today >= week.start && today <= week.end) { item.classList.add('current-week'); }
            const start = week.start.getDate(), end = week.end.getDate();
            const startMonth = week.start.getMonth() + 1, endMonth = week.end.getMonth() + 1;
            item.innerHTML = `<span>${index + 1}주차 (${startMonth}/${start}~${endMonth}/${end})</span><span>${weeklyProfit.toLocaleString()} 원</span>`;
            weeklySummaryContainer.appendChild(item);
        });
    }

    // 주차별 날짜 범위를 정확하게 계산하는 함수
    function getWeeksOfMonth(year, month) {
        // (이전과 동일)
        const weeks = [];
        const firstDayOfMonth = new Date(year, month, 1);
        const lastDayOfMonth = new Date(year, month + 1, 0);
        let currentDay = new Date(firstDayOfMonth);
        currentDay.setDate(currentDay.getDate() - firstDayOfMonth.getDay());
        while (currentDay <= lastDayOfMonth) {
            const startOfWeek = new Date(Math.max(firstDayOfMonth, currentDay));
            startOfWeek.setHours(0, 0, 0, 0);
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(endOfWeek.getDate() + (6 - startOfWeek.getDay() + 7) % 7);
            if (endOfWeek > lastDayOfMonth) { endOfWeek.setTime(lastDayOfMonth.getTime()); }
            endOfWeek.setHours(23, 59, 59, 999);
            weeks.push({ start: startOfWeek, end: endOfWeek });
            currentDay.setDate(currentDay.getDate() + 7);
        }
        return weeks;
    }
    
    // --- 초기 실행 ---
    fetchData(); 
});