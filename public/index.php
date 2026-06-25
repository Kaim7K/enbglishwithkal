<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<title>English With Kal</title>
<link href="fav.png" rel="icon" type="image/png"/>
<link href="https://fonts.googleapis.com" rel="preconnect"/>
<link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet"/>
<link href="https://cdn.jsdelivr.net/npm/remixicon@4.5.0/fonts/remixicon.css" rel="stylesheet"/>
<link href="assets/css/app.css" rel="stylesheet"/>
<script src="assets/js/core/bootstrap-theme.js"></script>
<style>
.lesson-cell { cursor: grab; transition: transform 0.15s, box-shadow 0.15s; }
.lesson-cell.dragging { opacity: 0.6; cursor: grabbing; transform: scale(1.02); box-shadow: 0 8px 24px rgba(0,0,0,0.15); z-index: 100; }
.lesson-cell.drag-over { background: rgba(37, 99, 235, 0.1) !important; border: 2px dashed var(--primary) !important; transform: scale(1.01); }
</style>
</head>
<body class="dark">
<div class="login-screen" id="loginScreen">
  <form class="login-card" id="loginForm">
    <div class="brand">
      <div class="brand-logo"><img alt="English With Kal" src="logoewk.png"/></div>
      <div class="brand-text"><h1>English With Kal</h1><span>Acesso restrito</span></div>
    </div>
    <h2>Login</h2>
    <p>Solicite os seus dados com Kal</p>
    <div class="form-grid" style="grid-template-columns:1fr;gap:12px">
      <div class="form-group">
        <label>Usuario</label>
        <input autocomplete="username" class="field" id="loginUser" placeholder="Usuario" required=""/>
      </div>
      <div class="form-group" style="position:relative">
        <label>Senha</label>
        <input autocomplete="current-password" class="field" id="loginPass" placeholder="Senha" required="" type="password" style="padding-right:40px"/>
        <button type="button" class="icon-btn" id="toggleLoginPass" style="position:absolute;right:8px;top:calc(50% + 10px);transform:translateY(-50%);width:32px;height:32px;border-radius:10px;background:transparent;border:0;cursor:pointer;z-index:2" title="Mostrar senha">
          <i class="ri-eye-line" id="toggleLoginPassIcon"></i>
        </button>
      </div>
    </div>
    <button class="btn btn-primary" style="width:100%;margin-top:16px" type="submit">
      <i class="ri-login-circle-line"></i> Entrar
    </button>
    <div class="login-error" id="loginError">Login ou senha invalidos.</div>
  </form>
</div>

<div class="app" id="appShell">
  <aside>
    <div class="brand">
      <div class="brand-logo"><img alt="English With Kal" src="logoewk.png"/></div>
      <div class="brand-text"><h1>English With Kal</h1><span>Financial OS</span></div>
    </div>
    <div class="sidebar-user" id="sidebarUser">
      <div class="sidebar-user-avatar" id="sidebarUserAvatar"><img alt="English With Kal" src="logoewk.png"/></div>
      <div class="sidebar-user-info">
        <div class="sidebar-user-name" id="sidebarUserName">Kal</div>
        <div class="sidebar-user-role" id="sidebarUserRole">Admin</div>
      </div>
      <div class="sidebar-user-actions">
        <button class="icon-btn sidebar-password" id="changePasswordBtn" title="Alterar senha" type="button"><i class="ri-lock-password-line"></i></button>
        <button class="icon-btn sidebar-logout" id="logoutBtn" title="Sair" type="button"><i class="ri-logout-box-r-line"></i></button>
      </div>
    </div>
    <nav class="nav">
      <div class="nav-group-label">Pessoal</div>
      <button class="active" data-page="finances" id="financeNavBtn"><i class="ri-wallet-3-line"></i> <span id="financeNavLabel">Financas</span></button>
      <button data-page="classes"><i class="ri-calendar-todo-line"></i> Aulas</button>
      <button class="teacher-only-nav" data-page="availability"><i class="ri-calendar-check-line"></i> Disponibilidade</button>
      <div class="nav-group-label">Registro</div>
      <button class="admin-only-nav" data-page="students"><i class="ri-user-line"></i> Alunos</button>
      <button class="admin-only-nav" data-page="teachers"><i class="ri-team-line"></i> Professores</button>
      <button class="admin-only-nav" data-page="languages"><i class="ri-translate-2"></i> Idiomas</button>
      <button class="admin-only-nav" data-page="plans"><i class="ri-price-tag-3-line"></i> Planos</button>
      <div class="nav-group-label">Outros</div>
      <button class="admin-only-nav" data-page="availability"><i class="ri-calendar-check-line"></i> Disponibilidade</button>
      <button class="admin-only-nav" data-page="reports"><i class="ri-bar-chart-line"></i> Relatorios</button>
      <button class="admin-only-nav" data-page="settings"><i class="ri-settings-3-line"></i> Ajustes</button>
    </nav>
    <div class="side-card">
      <small>Receita do mes</small>
      <strong id="sideTotal">R$ 0,00</strong>
    </div>
  </aside>

  <main>
    <!-- PAGINA FINANCAS -->
    <section class="page active" id="page-finances">
      <div class="topbar">
        <div class="page-title">
          <h2 id="financePageTitle">Financas</h2>
          <p id="financePageSubtitle">Controle por competencia mensal, planos, alunos e recebimentos.</p>
        </div>
        <div class="actions">
          <div class="month-nav">
            <button class="icon-btn" id="prevMonth" title="Mes anterior"><i class="ri-arrow-left-s-line"></i></button>
            <button class="month-display" id="monthDisplay" type="button">Junho 2026</button>
            <button class="icon-btn" id="nextMonth" title="Proximo mes"><i class="ri-arrow-right-s-line"></i></button>
            <div class="month-popover" id="monthPopup">
              <div class="month-popover-head">
                <button class="icon-btn" id="prevYear" type="button"><i class="ri-arrow-left-s-line"></i></button>
                <strong id="monthPopupYear">2026</strong>
                <button class="icon-btn" id="nextYear" type="button"><i class="ri-arrow-right-s-line"></i></button>
              </div>
              <div class="month-grid" id="monthGrid"></div>
            </div>
          </div>
          <button class="btn btn-ghost" id="todayBtn"><i class="ri-calendar-check-line"></i> Mes atual</button>
          <button class="btn btn-primary teacher-dashboard-actions" id="dashboardNewLessonBtn" type="button"><i class="ri-add-circle-line"></i> Nova aula</button>
          <button class="btn btn-ghost" id="themeBtn"><i class="ri-moon-line"></i> Tema</button>
          <button class="btn btn-primary" id="newStudentBtn"><i class="ri-add-line"></i> Novo aluno</button>
        </div>
      </div>
      <section class="grid stats">
        <div class="card stat"><div><small>Alunos ativos</small><strong id="totalStudents">0</strong><span class="hint primary">Competencia</span></div><div class="stat-icon icon-primary"><i class="ri-group-line"></i></div></div>
        <div class="card stat"><div><small>Recebido</small><strong id="receivedValue">R$ 0,00</strong><span class="hint success">Pago</span></div><div class="stat-icon icon-success"><i class="ri-checkbox-circle-line"></i></div></div>
        <div class="card stat"><div><small>A receber</small><strong id="pendingValue">R$ 0,00</strong><span class="hint warning">Pendente + atrasado</span></div><div class="stat-icon icon-warning"><i class="ri-time-line"></i></div></div>
        <div class="card stat"><div><small>Total previsto</small><strong id="totalValue">R$ 0,00</strong><span class="hint primary">Planos ativos</span></div><div class="stat-icon icon-primary"><i class="ri-line-chart-line"></i></div></div>
        <div class="card stat"><div><small>Inadimplentes</small><strong id="lateCount">0</strong><span class="hint danger">Atrasados</span></div><div class="stat-icon icon-danger"><i class="ri-alarm-warning-line"></i></div></div>
      </section>
      <section class="teacher-dashboard">
        <section class="grid stats" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:14px">
          <div class="card stat"><div><small>Meus alunos</small><strong id="dashStudentsTotal">0</strong><span class="hint primary">Vinculados</span></div><div class="stat-icon icon-primary"><i class="ri-group-line"></i></div></div>
          <div class="card stat"><div><small>Proximas aulas</small><strong id="dashUpcomingLessons">0</strong><span class="hint success">Agenda</span></div><div class="stat-icon icon-success"><i class="ri-calendar-check-line"></i></div></div>
          <div class="card stat"><div><small>Aulas no mes</small><strong id="dashMonthLessons">0</strong><span class="hint warning">Registros</span></div><div class="stat-icon icon-warning"><i class="ri-book-open-line"></i></div></div>
          <div class="card stat"><div><small>Presenca</small><strong id="dashPresenceRate">0%</strong><span class="hint primary">Mes</span></div><div class="stat-icon icon-primary"><i class="ri-line-chart-line"></i></div></div>
        </section>
        <section class="teacher-dashboard-analytics">
          <div class="card"><div class="section-head"><div><h3>Presenca por aluno</h3></div></div><div class="teacher-chart-list compact-bars" id="dashboardPresenceByStudent"></div></div>
          <div class="card"><div class="section-head"><div><h3>Status das aulas no mes</h3></div></div><div class="teacher-chart-list compact-bars" id="dashboardLessonStatusChart"></div></div>
        </section>
        <section class="card">
          <div class="section-head"><div><h3>Meus alunos</h3></div></div>
          <div class="teacher-dashboard-table" id="teacherDashboardStudents"></div>
        </section>
      </section>
      <section class="card finance-admin-card">
        <div class="section-head">
          <div><h3>Planilha financeira</h3><p>Lista financeira simples, com edicao direta e salvamento automatico em cada campo.</p></div>
          <span class="table-tip"><i class="ri-edit-line"></i> Editou, salvou automaticamente</span>
        </div>
        <div class="filters">
          <input class="field search" id="searchInput" placeholder="Buscar por nome, WhatsApp ou e-mail..."/>
          <select class="field" id="statusFilter"></select>
          <select class="field" id="planFilter"></select>
        </div>
        <div aria-label="Controle financeiro dos alunos" class="finance-table" role="table">
          <div class="finance-table-head" role="row">
            <span>Codigo</span><span>Aluno</span><span>Nivel</span><span>Idioma</span><span>Plano</span><span>Valor</span><span>Status</span><span>Professor</span><span>Venc.</span><span>WhatsApp</span><span>Notas</span><span>Acoes</span>
          </div>
          <div class="finance-table-body" id="studentsRows"></div>
        </div>
      </section>
    </section>

    <!-- PAGINA AULAS -->
    <section class="page" id="page-classes">
      <div class="topbar">
        <div class="page-title"><h2>Aulas</h2><p>Diario semanal sincronizado por professor, aluno, data e horario.</p></div>
        <div class="actions">
          <button class="btn btn-primary classes-primary-action" id="classesNewLessonBtn" type="button"><i class="ri-add-circle-line"></i> Nova aula</button>
          <select class="field" id="classesTeacherFilter" title="Professor"></select>
          <div class="month-nav compact-month">
            <button class="icon-btn" id="classesPrevMonth" title="Mes anterior"><i class="ri-arrow-left-s-line"></i></button>
            <button class="month-display" id="classesMonthLabel" type="button">Mes</button>
            <button class="icon-btn" id="classesNextMonth" title="Proximo mes"><i class="ri-arrow-right-s-line"></i></button>
          </div>
          <div class="month-nav compact-month week-nav">
            <button class="icon-btn" id="classesPrevWeek" title="Semana anterior"><i class="ri-arrow-left-s-line"></i></button>
            <button class="month-display" id="classesWeekLabel" type="button">Semana</button>
            <button class="icon-btn" id="classesNextWeek" title="Proxima semana"><i class="ri-arrow-right-s-line"></i></button>
          </div>
        </div>
      </div>
      <section class="classes-dashboard">
        <div class="grid classes-kpis">
          <div class="card stat compact-stat"><div><small>Aulas realizadas</small><strong id="classDoneTotal">0</strong><span class="hint success">Semana</span></div><div class="stat-icon icon-success"><i class="ri-checkbox-circle-line"></i></div></div>
          <div class="card stat compact-stat"><div><small>Aulas pendentes</small><strong id="classPendingTotal">0</strong><span class="hint warning">Semana</span></div><div class="stat-icon icon-warning"><i class="ri-time-line"></i></div></div>
          <div class="card stat compact-stat"><div><small>Faltas do aluno</small><strong id="classStudentAbsences">0</strong><span class="hint danger">Semana</span></div><div class="stat-icon icon-danger"><i class="ri-user-unfollow-line"></i></div></div>
          <div class="card stat compact-stat"><div><small>Presenca</small><strong id="classPresenceRate">0%</strong><span class="hint primary">Mes inteiro</span></div><div class="stat-icon icon-primary"><i class="ri-line-chart-line"></i></div></div>
        </div>
        <section class="grid classes-analytics">
          <div class="card"><div class="section-head"><div><h3>Ranking de presenca</h3><p>Alunos com melhor presenca no mes.</p></div></div><div class="teacher-chart-list compact-bars" id="classesPresenceRanking"></div></div>
          <div class="card"><div class="section-head"><div><h3>Evolucao semanal</h3><p>Realizadas, pendentes, faltas e reposicoes por semana.</p></div></div><div class="teacher-chart-list compact-bars" id="classesWeeklyEvolution"></div></div>
        </section>
      </section>
      <section class="card classes-diary-card">
        <div class="section-head">
          <div><h3>Diario semanal</h3><p>Escolha um horario e clique no dia para registrar a aula. O aluno, status e nota sao editados em modal interno.</p></div>
          <div class="class-legend" id="classStatusLegend"></div>
        </div>
        <div class="classes-table-wrap"><div class="classes-table" id="classesDiary"></div></div>
      </section>
    </section>

    <!-- PAGINA ALUNOS -->
    <section class="page" id="page-students">
      <div class="topbar">
        <div class="page-title"><h2>Alunos</h2><p>Registro oficial e centralizado. Financas, Professores, Relatorios e Metricas leem os dados desta base mensal.</p></div>
        <div class="actions">
          <div class="month-nav compact-month">
            <button class="icon-btn" onclick="changeMonth(-1)" title="Mes anterior"><i class="ri-arrow-left-s-line"></i></button>
            <button class="month-display" id="studentsMonthLabel" onclick="toggleMonthPopup()" type="button">Mes</button>
            <button class="icon-btn" onclick="changeMonth(1)" title="Proximo mes"><i class="ri-arrow-right-s-line"></i></button>
          </div>
          <button class="btn btn-primary" onclick="openStudentModal()"><i class="ri-add-line"></i> Novo aluno</button>
        </div>
      </div>
      <section class="students-dashboard">
        <div class="grid students-kpi-main">
          <div class="card stat smart-stat"><div><small>Receita recebida</small><strong id="studentsProfit">R$ 0,00</strong><span class="hint success" id="studentsEvolution">vs mes anterior</span></div><div class="stat-icon icon-success"><i class="ri-funds-line"></i></div><div class="sparkline" id="studentsReceivedSpark"></div></div>
          <div class="card stat smart-stat"><div><small>Receita prevista</small><strong id="studentsGross">R$ 0,00</strong><span class="hint primary">Base ativa</span></div><div class="stat-icon icon-primary"><i class="ri-calendar-check-line"></i></div><div class="sparkline" id="studentsExpectedSpark"></div></div>
          <div class="card stat smart-stat"><div><small>Ticket medio</small><strong id="studentsAvgTicket">R$ 0,00</strong><span class="hint muted">Por aluno ativo</span></div><div class="stat-icon icon-muted"><i class="ri-price-tag-3-line"></i></div><div class="sparkline" id="studentsTicketSpark"></div></div>
          <div class="card stat smart-stat"><div><small>Crescimento de alunos</small><strong id="studentsGrowthMonth">0</strong><span class="hint primary" id="studentsGrowthHint">Novos no mes</span></div><div class="stat-icon icon-primary"><i class="ri-user-add-line"></i></div><div class="sparkline" id="studentsGrowthSpark"></div></div>
        </div>
        <div class="students-status-strip">
          <div class="status-pill-card"><span>Ativos</span><strong id="studentsActiveMonth">0</strong><em id="studentsActiveRate">0%</em></div>
          <div class="status-pill-card"><span>Novos</span><strong id="studentsNewMonth">0</strong><em id="studentsNewRate">0%</em></div>
          <div class="status-pill-card warning"><span>Pendentes</span><strong id="studentsPendingMonth">0</strong><em id="studentsPendingRate">0%</em></div>
          <div class="status-pill-card muted"><span>Pausados/cancelados</span><strong id="studentsInactiveMonth">0</strong><em id="studentsInactiveRate">0%</em></div>
        </div>
      </section>
      <section class="card">
        <div class="section-head">
          <div><h3>Registro oficial de alunos</h3><p>Edite aqui. As demais telas atualizam automaticamente porque usam a mesma fonte de dados.</p></div>
          <span class="table-tip"><i class="ri-database-2-line"></i> Fonte unica</span>
        </div>
        <div aria-label="Registro oficial de alunos" class="finance-table" role="table">
          <div class="finance-table-head" role="row">
            <span>Codigo</span><span>Aluno</span><span>Nivel</span><span>Idioma</span><span>Plano</span><span>Valor</span><span>Status</span><span>Professor</span><span>Venc.</span><span>WhatsApp</span><span>Notas</span><span>Acoes</span>
          </div>
          <div class="finance-table-body" id="officialStudentsRows"></div>
        </div>
      </section>
      <section class="grid students-analytics-grid clean-analytics">
        <div class="card analytics-card wide">
          <div class="section-head"><div><h3>Receita dos ultimos meses</h3><p>Comparativo util: recebido x previsto.</p></div></div>
          <div class="trend-chart" id="studentsRevenueTrend"></div>
        </div>
        <div class="card analytics-card">
          <div class="section-head"><div><h3>Distribuicao da base</h3><p>Planos, niveis e idiomas em leitura compacta.</p></div></div>
          <div class="teacher-chart-list compact-bars" id="studentsBaseMixChart"></div>
        </div>
      </section>
    </section>

    <!-- PAGINA PLANOS -->
    <section class="page" id="page-plans">
      <div class="topbar">
        <div class="page-title"><h2>Planos</h2><p>Gerencie nome, cor, valor mensal, descricao e status dos planos.</p></div>
        <button class="btn btn-primary" id="newPlanBtn"><i class="ri-add-line"></i> Novo plano</button>
      </div>
      <section class="plans-grid" id="plansGrid"></section>
    </section>

    <!-- PAGINA PROFESSORES -->
    <section class="page" id="page-teachers">
      <div class="topbar">
        <div class="page-title"><h2>Professores</h2><p>Cadastro, gestao, filtros e analise operacional dos professores da escola.</p></div>
        <div class="actions">
          <button class="btn btn-ghost" id="exportTeachersBtn"><i class="ri-file-excel-2-line"></i> Exportar Excel</button>
          <button class="btn btn-primary" id="newTeacherBtn"><i class="ri-add-line"></i> Novo professor</button>
        </div>
      </div>
      <section class="grid teachers-stats">
        <div class="card stat"><div><small>Professores com alunos</small><strong id="teachersTotal">0</strong><span class="hint primary">No mes</span></div><div class="stat-icon icon-primary"><i class="ri-team-line"></i></div></div>
        <div class="card stat"><div><small>Receita media</small><strong id="teachersAverageTrials">R$ 0,00</strong><span class="hint success">Por professor</span></div><div class="stat-icon icon-success"><i class="ri-bar-chart-box-line"></i></div></div>
        <div class="card stat"><div><small>Alunos vinculados</small><strong id="teachersTrialsTotal">0</strong><span class="hint warning">No mes</span></div><div class="stat-icon icon-warning"><i class="ri-presentation-line"></i></div></div>
        <div class="card stat"><div><small>Receita total</small><strong id="teachersTopLanguage">R$ 0,00</strong><span class="hint primary">Alunos ativos</span></div><div class="stat-icon icon-primary"><i class="ri-translate"></i></div></div>
        <div class="card stat"><div><small>Status dominante</small><strong id="teachersTopLevel">-</strong><span class="hint muted">Maior grupo</span></div><div class="stat-icon icon-muted"><i class="ri-graduation-cap-line"></i></div></div>
      </section>
      <section class="grid teacher-charts clean-teacher-charts">
        <div class="card">
          <div class="section-head"><div><h3>Receita e alunos por professor</h3><p>Um unico grafico operacional, sem repeticao com os cards.</p></div></div>
          <div class="teacher-chart-list" id="teachersRevenueChart"></div>
        </div>
      </section>
      <section class="card">
        <div class="section-head">
          <div><h3>Tabela de professores</h3><p>Edicao rapida com salvamento automatico, filtros, ordenacao e paginacao.</p></div>
          <span class="table-tip"><i class="ri-edit-line"></i> Editou, salvou automaticamente</span>
        </div>
        <div class="filters">
          <input class="field search" id="teacherSearchInput" placeholder="Buscar por nome, PIX, WhatsApp ou observacoes..."/>
          <select class="field" id="teacherLanguageFilter"></select>
          <select class="field" id="teacherLevelFilter"></select>
          <select class="field" id="teacherPageSize">
            <option value="5">5 por pagina</option>
            <option value="10">10 por pagina</option>
            <option value="25">25 por pagina</option>
          </select>
        </div>
        <div aria-label="Cadastro de professores" class="finance-table" role="table">
          <div class="teacher-table-head" role="row">
            <button data-teacher-sort="name">Nome <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="level">Nivel <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="languageId">Idioma <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="phone">WhatsApp <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="country">Pais <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="pix">PIX <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="spreadsheet">Painel <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="trialClasses">Aulas exp. <i class="ri-arrow-up-down-line"></i></button>
            <button data-teacher-sort="notes">Observacoes <i class="ri-arrow-up-down-line"></i></button>
            <span>Acoes</span>
          </div>
          <div class="finance-table-body" id="teachersRows"></div>
        </div>
        <div class="pagination">
          <span id="teachersPaginationInfo">0 registros</span>
          <div class="pagination-actions">
            <button class="btn btn-ghost" id="teachersPrevPage"><i class="ri-arrow-left-s-line"></i> Anterior</button>
            <span id="teachersCurrentPage">Pagina 1</span>
            <button class="btn btn-ghost" id="teachersNextPage">Proxima <i class="ri-arrow-right-s-line"></i></button>
          </div>
        </div>
      </section>
    </section>

    <!-- PAGINA IDIOMAS -->
    <section class="page" id="page-languages">
      <div class="topbar">
        <div class="page-title"><h2>Idiomas</h2><p>Configuracao central de idiomas usados em toda a plataforma.</p></div>
      </div>
      <section class="languages-grid">
        <div class="card">
          <div class="section-head"><div><h3>Novo idioma</h3><p>Cadastre o idioma uma vez para reutilizar em professores e demais modulos.</p></div></div>
          <form class="form-grid" id="languageForm">
            <input id="languageId" type="hidden"/>
            <div class="form-group"><label>Nome do idioma</label><input class="field" id="languageName" placeholder="Ex.: Ingles" required=""/></div>
            <div class="form-group"><label>Cor do idioma</label><input class="field" id="languageColor" type="color" value="#2563EB"/></div>
            <div class="form-group full"><button class="btn btn-primary" type="submit"><i class="ri-save-line"></i> Salvar idioma</button></div>
          </form>
        </div>
        <div class="card">
          <div class="section-head"><div><h3>Idiomas cadastrados</h3><p>Excluir so e permitido quando nao houver professor vinculado.</p></div></div>
          <div class="language-list" id="languagesList"></div>
        </div>
      </section>
    </section>

    <!-- PAGINA DISPONIBILIDADE -->
    <section class="page" id="page-availability">
      <div class="topbar">
        <div class="page-title"><h2>Disponibilidade</h2><p>Grade semanal de disponibilidade dos professores.</p></div>
        <div class="actions">
          <select class="field admin-only-nav" id="availabilityTeacherFilter"></select>
          <button class="btn btn-ghost admin-only-nav" id="availabilityShowAllBtn" type="button"><i class="ri-team-line"></i> Comparar todos</button>
        </div>
      </div>
      <section class="grid availability-kpis">
        <div class="card stat compact-stat"><div><small>Horarios disponiveis</small><strong id="availabilityTotalSlots">0</strong><span class="hint success">Grade semanal</span></div><div class="stat-icon icon-success"><i class="ri-calendar-check-line"></i></div></div>
        <div class="card stat compact-stat"><div><small>Horarios ocupados</small><strong id="availabilityBusySlots">0</strong><span class="hint warning">Aulas registradas</span></div><div class="stat-icon icon-warning"><i class="ri-calendar-event-line"></i></div></div>
        <div class="card stat compact-stat"><div><small>Conflitos</small><strong id="availabilityConflicts">0</strong><span class="hint danger">Mesmo horario</span></div><div class="stat-icon icon-danger"><i class="ri-error-warning-line"></i></div></div>
        <div class="card stat compact-stat"><div><small>Cobertura</small><strong id="availabilityCoverage">0%</strong><span class="hint primary">Segunda a sexta</span></div><div class="stat-icon icon-primary"><i class="ri-pulse-line"></i></div></div>
      </section>
      <section class="grid availability-layout">
        <div class="card availability-main-card">
          <div class="section-head">
            <div><h3 id="availabilityGridTitle">Minha disponibilidade</h3><p>Clique nos horarios para marcar ou desmarcar disponibilidade.</p></div>
            <div class="class-legend">
              <span class="status-badge-soft avail-dot-on">Disponivel</span>
              <span class="status-badge-soft avail-dot-busy">Ocupado</span>
              <span class="status-badge-soft avail-dot-conflict">Conflito</span>
            </div>
          </div>
          <div class="availability-table-wrap"><div class="availability-table" id="availabilityGrid"></div></div>
        </div>
        <div class="card admin-only-nav availability-admin-card">
          <div class="section-head"><div><h3>Comparativo dos professores</h3><p>Resumo compacto para localizar disponibilidade e conflitos.</p></div></div>
          <div class="availability-comparison" id="availabilityComparison"></div>
        </div>
      </section>
    </section>

    <!-- PAGINA RELATORIOS -->
    <section class="page" id="page-reports">
      <div class="topbar">
        <div class="page-title"><h2>Relatorios</h2><p>Visao analitica local, sem backend.</p></div>
      </div>
      <div class="card placeholder">Base pronta para exportacao CSV/PDF, historico anual e comparativos futuros.</div>
    </section>

    <!-- PAGINA AJUSTES -->
    <section class="page" id="page-settings">
      <div class="topbar">
        <div class="page-title"><h2>Ajustes</h2><p>Configuracoes visuais e persistencia local.</p></div>
      </div>
      <div class="card">
        <div class="section-head"><div><h3>Banco de dados</h3><p>Dados salvos no MySQL. Use exportacao/importacao para backup completo da planilha.</p></div></div>
        <div class="actions" style="justify-content:flex-start">
          <button class="btn btn-ghost" id="exportFullDataBtn" type="button"><i class="ri-download-2-line"></i> Exportar dados completos</button>
          <button class="btn btn-ghost" id="importFullDataBtn" type="button"><i class="ri-upload-2-line"></i> Importar dados completos</button>
          <input accept="application/json,.json" hidden="" id="importFullDataInput" type="file"/>
          <button class="btn btn-danger" id="resetBtn" type="button"><i class="ri-delete-bin-line"></i> Zerar dados</button>
        </div>
      </div>
    </section>
  </main>
</div>

<!-- MODAL AULA -->
<div class="modal-backdrop" id="classLessonModal">
  <div class="modal">
    <div class="modal-header">
      <h3 id="classLessonModalTitle">Registrar aula</h3>
      <button class="icon-btn" onclick="closeClassLessonModal()" type="button"><i class="ri-close-line"></i></button>
    </div>
    <form id="classLessonForm">
      <div class="modal-body">
        <div class="class-modal-meta">
          <div><span>Professor</span><strong id="classLessonTeacherLabel">-</strong></div>
          <div><span>Data</span><strong id="classLessonDateLabel">-</strong></div>
          <div><span>Horario</span><strong id="classLessonTimeLabel">-</strong></div>
        </div>
        <input id="classLessonOriginalStudent" type="hidden"/>
        <input id="classLessonDate" type="hidden"/>
        <input id="classLessonTime" type="hidden"/>
        <div class="form-grid">
          <div class="form-group"><label>Aluno</label><select class="field" id="classLessonStudent" required=""></select></div>
          <div class="form-group"><label>Status</label><select class="field" id="classLessonStatus">
            <option value="">Sem registro</option>
            <option value="Presenca">Presenca</option>
            <option value="Falta - Aula">Falta - Aula</option>
            <option value="Falta • Aula Pendente">Falta • Aula Pendente</option>
            <option value="Reposicao - Feita">Reposicao - Feita</option>
            <option value="Reposicao - Perdida">Reposicao - Perdida</option>
            <option value="Falta - Professor">Falta - Professor</option>
          </select></div>
          <div class="form-group full"><label>Link da aula</label><input class="field" id="classLessonLink" placeholder="https://..." type="url"/></div>
          <div class="form-group full"><label>Notas internas da aula</label><textarea class="field" id="classLessonNote" placeholder="Observacoes internas do professor."></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-danger" id="classLessonDeleteBtn" type="button"><i class="ri-delete-bin-line"></i> Limpar registro</button>
        <button class="btn btn-ghost" onclick="closeClassLessonModal()" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit"><i class="ri-save-line"></i> Salvar aula</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL ALUNO -->
<div class="modal-backdrop" id="studentModal">
  <div class="modal">
    <div class="modal-header">
      <h3 id="studentModalTitle">Novo aluno</h3>
      <button class="icon-btn" onclick="closeStudentModal()"><i class="ri-close-line"></i></button>
    </div>
    <form id="studentForm">
      <div class="modal-body">
        <input id="studentId" type="hidden"/>
        <div class="form-grid">
          <div class="form-group"><label>Nome completo</label><input class="field" id="studentName" required=""/></div>
          <div class="form-group"><label>WhatsApp</label><input class="field" id="studentPhone"/></div>
          <div class="form-group"><label>E-mail</label><input class="field" id="studentEmail" type="email"/></div>
          <div class="form-group"><label>Dia de vencimento</label><input class="field" id="studentDueDay" max="31" min="1" required="" type="number"/></div>
          <div class="form-group"><label>Plano</label><select class="field" id="studentPlan" required=""></select></div>
          <div class="form-group"><label>Valor mensal</label><input class="field" id="studentValue" min="0" required="" step="0.01" type="number"/></div>
          <div class="form-group"><label>Status</label><select class="field" id="studentStatus" required=""></select></div>
          <div class="form-group"><label>Professor responsavel</label><select class="field" id="studentTeacher" required=""></select></div>
          <div class="form-group"><label>Nivel do aluno</label><select class="field" id="studentEnglishLevel" required=""></select></div>
          <div class="form-group"><label>Idioma do aluno</label><select class="field" id="studentLanguage" required=""></select></div>
          <div class="form-group"><label>Data de inicio</label><input class="field" id="studentStartDate" type="date"/></div>
          <div class="form-group"><label>Dia desejado</label><select class="field" id="studentDesiredDay">
            <option value="">Nao definido</option>
            <option value="1">Segunda</option>
            <option value="2">Terca</option>
            <option value="3">Quarta</option>
            <option value="4">Quinta</option>
            <option value="5">Sexta</option>
          </select></div>
          <div class="form-group"><label>Horario desejado</label><select class="field" id="studentDesiredTime"></select></div>
          <div class="form-group full"><label>Professores disponiveis</label><div class="availability-match-box" id="studentAvailabilityMatches">Informe nivel, idioma, dia e horario para filtrar professores disponiveis.</div></div>
          <div class="form-group full"><label>Notas</label><textarea class="field" id="studentNotes"></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="closeStudentModal()" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit">Salvar aluno</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL PLANO -->
<div class="modal-backdrop" id="planModal">
  <div class="modal">
    <div class="modal-header">
      <h3 id="planModalTitle">Novo plano</h3>
      <button class="icon-btn" onclick="closePlanModal()"><i class="ri-close-line"></i></button>
    </div>
    <form id="planForm">
      <div class="modal-body">
        <input id="planId" type="hidden"/>
        <div class="form-grid">
          <div class="form-group"><label>Nome do plano</label><input class="field" id="planName" required=""/></div>
          <div class="form-group"><label>Cor do plano</label><input class="field" id="planColor" required="" type="color"/></div>
          <div class="form-group"><label>Valor mensal</label><input class="field" id="planPrice" min="0" required="" step="0.01" type="number"/></div>
          <div class="form-group"><label>Status</label><select class="field" id="planActive"><option value="true">Ativo</option><option value="false">Inativo</option></select></div>
          <div class="form-group full"><label>Descricao opcional</label><textarea class="field" id="planDescription"></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="closePlanModal()" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit">Salvar plano</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL PROFESSOR -->
<div class="modal-backdrop" id="teacherModal">
  <div class="modal">
    <div class="modal-header">
      <h3 id="teacherModalTitle">Novo professor</h3>
      <button class="icon-btn" onclick="closeTeacherModal()"><i class="ri-close-line"></i></button>
    </div>
    <form id="teacherForm">
      <div class="modal-body">
        <input id="teacherId" type="hidden"/>
        <div class="form-grid">
          <div class="form-group"><label>Nome completo</label><input class="field" id="teacherName" required=""/></div>
          <div class="form-group"><label>Nivel de ensino</label><select class="field" id="teacherLevel" required=""></select></div>
          <div class="form-group"><label>Painel externo opcional</label><input class="field" id="teacherSpreadsheet" placeholder="https://..." type="url"/></div>
          <div class="form-group"><label>PIX</label><input class="field" id="teacherPix"/></div>
          <div class="form-group"><label>Aulas experimentais</label><input class="field" id="teacherTrials" min="0" step="1" type="number"/></div>
          <div class="form-group"><label>Numero / WhatsApp</label><input class="field" id="teacherPhone"/></div>
          <div class="form-group"><label>Pais do professor</label><input class="field" id="teacherCountry" placeholder="Ex.: Brasil" value="Brasil"/></div>
          <div class="form-group"><label>Idioma</label><select class="field" id="teacherLanguage" required=""></select></div>
          <div class="form-group"><label>Login</label><input class="field" id="teacherLogin" placeholder="kaimargolo"/></div>
          <div class="form-group">
            <label>Senha <small id="teacherPasswordStatus" style="color:var(--muted);font-weight:500"></small></label>
            <div class="field-with-button">
              <input class="field" id="teacherPassword" placeholder="Nova senha de acesso" type="text" autocomplete="new-password"/>
              <button class="btn btn-ghost" id="generateTeacherPasswordBtn" type="button"><i class="ri-key-2-line"></i> Gerar</button>
            </div>
          </div>
          <div class="form-group full"><label>Observacoes</label><textarea class="field" id="teacherNotes"></textarea></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="closeTeacherModal()" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit">Salvar professor</button>
      </div>
    </form>
  </div>
</div>

<!-- MODAL PAINEL PROFESSOR -->
<div class="modal-backdrop" id="teacherPanelModal">
  <div class="modal" style="width:min(920px,100%)">
    <div class="modal-header">
      <h3 id="teacherPanelTitle">Painel do professor</h3>
      <button class="icon-btn" onclick="closeTeacherPanelModal()" type="button"><i class="ri-close-line"></i></button>
    </div>
    <div class="modal-body">
      <div class="teacher-panel-summary" id="teacherPanelSummary"></div>
      <div class="section-head" style="margin-top:4px"><div><h3>Aulas do professor</h3><p>Registros vinculados aos alunos deste professor.</p></div></div>
      <div class="teacher-panel-lessons" id="teacherPanelLessons"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="closeTeacherPanelModal()" type="button">Fechar</button>
    </div>
  </div>
</div>

<!-- MODAL SENHA -->
<div class="modal-backdrop" id="passwordModal">
  <div class="modal" style="width:min(520px,100%)">
    <div class="modal-header">
      <h3 id="passwordModalTitle">Alterar senha</h3>
      <button class="icon-btn" onclick="closePasswordModal()" type="button"><i class="ri-close-line"></i></button>
    </div>
    <form id="passwordForm">
      <div class="modal-body password-grid">
        <input id="passwordTargetTeacherId" type="hidden"/>
        <div class="form-group" id="currentPasswordGroup">
          <label>Senha atual</label>
          <input autocomplete="current-password" class="field" id="currentPasswordInput" type="password"/>
        </div>
        <div class="form-group">
          <label>Nova senha</label>
          <input autocomplete="new-password" class="field" id="newPasswordInput" required="" type="password"/>
        </div>
        <div class="form-group">
          <label>Confirmar nova senha</label>
          <input autocomplete="new-password" class="field" id="confirmPasswordInput" required="" type="password"/>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="closePasswordModal()" type="button">Cancelar</button>
        <button class="btn btn-primary" type="submit">Salvar senha</button>
      </div>
    </form>
  </div>
</div>

<div class="toast" id="toast"></div>

<script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
<script src="assets/js/core/app.core.js"></script>
<script src="assets/js/core/app.core.patches.js"></script>
<script src="assets/js/features/classes-system.js"></script>
<script src="assets/js/features/availability-system.js"></script>
<script src="assets/js/features/teacher-routing.js"></script>
<script src="assets/js/ui/month-popover.js"></script>
<script src="assets/js/features/student-dashboard.js"></script>
<script src="assets/js/features/teacher-matching.js"></script>
<script src="assets/js/core/auth.js"></script>
<script src="assets/js/features/professional-system.js"></script>
</body>
</html>