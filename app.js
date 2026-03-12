document.addEventListener('DOMContentLoaded', function() {
    class TradingApp {
        constructor() {
            this.workspaces = [];
            this.currentWorkspace = null;
            this.maxPanels = 8;
            this.nextPanelId = 1;
            
            // DOM Elements
            this.workspaceBtn = document.getElementById('workspace-btn');
            this.newWorkspaceBtn = document.getElementById('new-workspace');
            this.workspaceDropdown = document.getElementById('workspace-dropdown');
            this.workspaceList = document.getElementById('workspace-list');
            this.layoutGrid = document.getElementById('layout-grid');
            this.addPanelBtn = document.getElementById('add-panel-btn');
            this.panelTypeModal = document.getElementById('panel-type-modal');
            
            // Initialize
            this.initWorkspaces();
            this.initEventListeners();
            this.initDragAndDrop();
            this.updateServerTime();
            
            // Load first workspace
            if (this.workspaces.length > 0) {
                this.switchWorkspace(this.workspaces[0].id);
            }
        }
        
        initWorkspaces() {
            // Load workspaces from localStorage or create default
            const savedWorkspaces = localStorage.getItem('tradingViewWorkspaces');
            if (savedWorkspaces) {
                this.workspaces = JSON.parse(savedWorkspaces);
                this.nextPanelId = Math.max(...this.workspaces.flatMap(w => w.panels.map(p => p.id))) + 1;
            } else {
                // Create default workspace
                this.workspaces = [
                    {
                        id: 1,
                        name: 'Default Workspace',
                        layout: '1x1',
                        panels: [
                            { id: 1, type: 'chart', symbol: 'BTC/USD' }
                        ]
                    }
                ];
                this.nextPanelId = 2;
                this.saveWorkspaces();
            }
        }
        
        saveWorkspaces() {
            localStorage.setItem('tradingViewWorkspaces', JSON.stringify(this.workspaces));
        }
        
        initEventListeners() {
            // Workspace controls
            this.workspaceBtn.addEventListener('click', () => {
                this.workspaceDropdown.classList.toggle('show');
                this.renderWorkspaceList();
            });
            
            this.newWorkspaceBtn.addEventListener('click', () => this.createWorkspace());
            
            document.addEventListener('click', (e) => {
                if (!this.workspaceBtn.contains(e.target) && !this.workspaceDropdown.contains(e.target)) {
                    this.workspaceDropdown.classList.remove('show');
                }
            });
            
            // Panel tabs
            document.querySelectorAll('.panel-tab').forEach(tab => {
                tab.addEventListener('click', () => {
                    const panelType = tab.dataset.panel;
                    this.switchPanelTab(tab, panelType);
                });
            });
            
            // Layout controls
            document.querySelectorAll('.layout-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const layout = btn.dataset.layout;
                    this.changeLayout(layout);
                });
            });
            
            // Add panel button
            this.addPanelBtn.addEventListener('click', () => {
                this.panelTypeModal.classList.add('show');
            });
            
            // Panel type selection
            document.querySelectorAll('.panel-type').forEach(type => {
                type.addEventListener('click', () => {
                    const panelType = type.dataset.type;
                    this.addPanel(panelType);
                    this.panelTypeModal.classList.remove('show');
                });
            });
            
            // Modal close
            document.querySelector('.modal-close').addEventListener('click', () => {
                this.panelTypeModal.classList.remove('show');
            });
            
            // Watchlist items
            document.querySelectorAll('.watchlist-items li').forEach(item => {
                item.addEventListener('click', () => {
                    const symbol = item.dataset.symbol;
                    this.updateChartSymbol(symbol);
                });
            });
            
            // Panel close buttons
            document.addEventListener('click', (e) => {
                if (e.target.closest('.panel-close')) {
                    const panel = e.target.closest('.panel');
                    const panelId = parseInt(panel.dataset.panelId);
                    this.removePanel(panelId);
                }
            });
        }
        
        initDragAndDrop() {
            interact('.panel')
                .draggable({
                    inertia: true,
                    modifiers: [
                        interact.modifiers.restrictRect({
                            restriction: 'parent',
                            endOnly: true
                        })
                    ],
                    autoScroll: true,
                    listeners: {
                        start: (event) => {
                            event.target.classList.add('dragging');
                            event.target.style.zIndex = 100;
                        },
                        move: (event) => {
                            const target = event.target;
                            const x = (parseFloat(target.getAttribute('data-x')) || 0) + event.dx;
                            const y = (parseFloat(target.getAttribute('data-y')) || 0) + event.dy;
                            
                            target.style.transform = `translate(${x}px, ${y}px)`;
                            target.setAttribute('data-x', x);
                            target.setAttribute('data-y', y);
                        },
                        end: (event) => {
                            event.target.classList.remove('dragging');
                            event.target.style.zIndex = '';
                            event.target.style.transform = '';
                            event.target.removeAttribute('data-x');
                            event.target.removeAttribute('data-y');
                        }
                    }
                });
        }
        
        renderWorkspaceList() {
            this.workspaceList.innerHTML = '';
            
            this.workspaces.forEach(workspace => {
                const workspaceItem = document.createElement('div');
                workspaceItem.className = `workspace-item ${workspace.id === this.currentWorkspace?.id ? 'active' : ''}`;
                workspaceItem.innerHTML = `
                    <span>${workspace.name}</span>
                    <span class="workspace-actions">
                        <i class="fas fa-edit edit-workspace" data-id="${workspace.id}"></i>
                        <i class="fas fa-trash delete-workspace" data-id="${workspace.id}"></i>
                    </span>
                `;
                
                workspaceItem.addEventListener('click', (e) => {
                    if (!e.target.classList.contains('edit-workspace') && !e.target.classList.contains('delete-workspace')) {
                        this.switchWorkspace(workspace.id);
                        this.workspaceDropdown.classList.remove('show');
                    }
                });
                
                const editBtn = workspaceItem.querySelector('.edit-workspace');
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.renameWorkspace(workspace.id);
                });
                
                const deleteBtn = workspaceItem.querySelector('.delete-workspace');
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteWorkspace(workspace.id);
                });
                
                this.workspaceList.appendChild(workspaceItem);
            });
        }
        
        createWorkspace(name = `Workspace ${this.workspaces.length + 1}`) {
            const newWorkspace = {
                id: Date.now(),
                name,
                layout: '1x1',
                panels: [
                    { id: this.nextPanelId++, type: 'chart', symbol: 'BTC/USD' }
                ]
            };
            
            this.workspaces.push(newWorkspace);
            this.saveWorkspaces();
            this.switchWorkspace(newWorkspace.id);
            this.workspaceDropdown.classList.remove('show');
        }
        
        renameWorkspace(workspaceId) {
            const workspace = this.workspaces.find(w => w.id === workspaceId);
            if (!workspace) return;
            
            const newName = prompt('Enter new workspace name:', workspace.name);
            if (newName && newName.trim() !== '') {
                workspace.name = newName.trim();
                this.saveWorkspaces();
                this.renderWorkspaceList();
                
                if (this.currentWorkspace?.id === workspaceId) {
                    this.workspaceBtn.querySelector('span').textContent = workspace.name;
                }
            }
        }
        
        deleteWorkspace(workspaceId) {
            if (this.workspaces.length <= 1) {
                alert('You must have at least one workspace');
                return;
            }
            
            if (confirm('Are you sure you want to delete this workspace?')) {
                this.workspaces = this.workspaces.filter(w => w.id !== workspaceId);
                this.saveWorkspaces();
                this.renderWorkspaceList();
                
                if (this.currentWorkspace?.id === workspaceId) {
                    this.switchWorkspace(this.workspaces[0].id);
                }
            }
        }
        
        switchWorkspace(workspaceId) {
            const workspace = this.workspaces.find(w => w.id === workspaceId);
            if (!workspace) return;
            
            this.currentWorkspace = workspace;
            this.workspaceBtn.innerHTML = `${workspace.name} <i class="fas fa-caret-down"></i>`;
            this.renderWorkspace();
        }
        
        renderWorkspace() {
            if (!this.currentWorkspace) return;
            
            // Update layout
            this.layoutGrid.dataset.layout = this.currentWorkspace.layout;
            
            // Update active layout button
            document.querySelectorAll('.layout-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.layout === this.currentWorkspace.layout);
            });
            
            // Clear existing panels
            this.layoutGrid.innerHTML = '';
            
            // Create panels
            this.currentWorkspace.panels.forEach(panelConfig => {
                const panel = this.createPanelElement(panelConfig);
                this.layoutGrid.appendChild(panel);
                
                // Initialize chart if needed
                if (panelConfig.type === 'chart') {
                    this.initChart(panelConfig.id, panelConfig.symbol);
                }
            });
            
            // Update add panel button state
            this.addPanelBtn.disabled = this.currentWorkspace.panels.length >= this.maxPanels;
        }
        
        createPanelElement(config) {
            const panel = document.createElement('div');
            panel.className = `panel ${config.type}-panel`;
            panel.dataset.panelId = config.id;
            
            let panelTitle = '';
            let panelContent = '';
            
            switch(config.type) {
                case 'chart':
                    panelTitle = `
                        <span class="symbol-display">${config.symbol || 'Select Symbol'}</span>
                        <span class="price-display">${config.lastPrice || ''}</span>
                        <span class="change-display ${config.change >= 0 ? 'positive' : 'negative'}">
                            ${config.change ? (config.change > 0 ? '+' : '') + config.change + '%' : ''}
                        </span>
                    `;
                    panelContent = `<div class="chart-container" id="chart-${config.id}"></div>`;
                    break;
                case 'watchlist':
                    panelTitle = 'Watchlist';
                    panelContent = `
                        <div class="watchlist-items">
                            <li data-symbol="BTC/USD">BTC/USD <span class="price">$36,542.12</span> <span class="change positive">+2.34%</span></li>
                            <li data-symbol="ETH/USD">ETH/USD <span class="price">$1,985.76</span> <span class="change positive">+1.56%</span></li>
                            <li data-symbol="AAPL">AAPL <span class="price">$189.34</span> <span class="change negative">-0.45%</span></li>
                        </ul>
                    `;
                    break;
                case 'orderbook':
                    panelTitle = 'Order Book';
                    panelContent = '<p>Order book content would go here</p>';
                    break;
                case 'news':
                    panelTitle = 'News';
                    panelContent = '<p>News feed would go here</p>';
                    break;
                default:
                    panelTitle = 'Panel';
                    panelContent = '<p>Panel content</p>';
            }
            
            panel.innerHTML = `
                <div class="panel-header">
                    <div class="panel-title">${panelTitle}</div>
                    <div class="panel-actions">
                        <button class="panel-settings"><i class="fas fa-cog"></i></button>
                        <button class="panel-close"><i class="fas fa-times"></i></button>
                    </div>
                </div>
                <div class="panel-content">
                    ${panelContent}
                </div>
            `;
            
            return panel;
        }
        
        switchPanelTab(clickedTab, panelType) {
            // Get the parent tabs container
            const tabsContainer = clickedTab.closest('.panel-tabs');
            
            // Update active tab
            tabsContainer.querySelectorAll('.panel-tab').forEach(tab => {
                tab.classList.remove('active');
            });
            clickedTab.classList.add('active');
            
            // Get the parent sidebar
            const sidebar = tabsContainer.closest('aside');
            
            // Update active panel content
            sidebar.querySelectorAll('.panel-content').forEach(content => {
                content.classList.remove('active');
            });
            sidebar.querySelector(`#${panelType}-panel`).classList.add('active');
        }
        
        changeLayout(layout) {
            if (!this.currentWorkspace) return;
            
            this.currentWorkspace.layout = layout;
            this.saveWorkspaces();
            this.renderWorkspace();
        }
        
        addPanel(panelType) {
            if (!this.currentWorkspace) return;
            
            if (this.currentWorkspace.panels.length >= this.maxPanels) {
                alert(`Maximum of ${this.maxPanels} panels reached`);
                return;
            }
            
            const newPanel = {
                id: this.nextPanelId++,
                type: panelType
            };
            
            if (panelType === 'chart') {
                newPanel.symbol = 'BTC/USD';
            }
            
            this.currentWorkspace.panels.push(newPanel);
            this.saveWorkspaces();
            this.renderWorkspace();
        }
        
        removePanel(panelId) {
            if (!this.currentWorkspace) return;
            
            if (this.currentWorkspace.panels.length <= 1) {
                alert('You must have at least one panel');
                return;
            }
            
            this.currentWorkspace.panels = this.currentWorkspace.panels.filter(p => p.id !== panelId);
            this.saveWorkspaces();
            this.renderWorkspace();
        }
        
        initChart(panelId, symbol) {
            // In a real app, you would use a proper charting library like Lightweight Charts
            // This is a simplified version using Chart.js for demonstration
            
            const ctx = document.getElementById(`chart-${panelId}`).getContext('2d');
            
            // Generate some random data
            const labels = [];
            const data = [];
            let currentPrice = 36500;
            
            for (let i = 0; i < 50; i++) {
                labels.push('');
                currentPrice += (Math.random() - 0.5) * 500;
                data.push(currentPrice);
            }
            
            new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: symbol,
                        data: data,
                        borderColor: '#2962ff',
                        borderWidth: 2,
                        pointRadius: 0,
                        tension: 0.1,
                        fill: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        x: {
                            display: false
                        },
                        y: {
                            display: true,
                            grid: {
                                color: 'rgba(255, 255, 255, 0.1)'
                            },
                            ticks: {
                                color: '#d1d4dc'
                            }
                        }
                    }
                }
            });
        }
        
        updateChartSymbol(symbol) {
            if (!this.currentWorkspace) return;
            
            // Find the first chart panel
            const chartPanel = this.currentWorkspace.panels.find(p => p.type === 'chart');
            if (chartPanel) {
                chartPanel.symbol = symbol;
                this.saveWorkspaces();
                this.renderWorkspace();
            }
        }
        
        updateServerTime() {
            const updateTime = () => {
                const now = new Date();
                const timeStr = now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
                document.getElementById('server-time').textContent = timeStr;
            };
            
            updateTime();
            setInterval(updateTime, 1000);
        }
    }
    
    // Initialize the app
    new TradingApp();
});