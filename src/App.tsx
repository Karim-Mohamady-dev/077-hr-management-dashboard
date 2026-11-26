import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Buildings,
  CalendarCheck,
  FileText,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  SquaresFour,
  Trash,
  Translate,
  Users,
} from '@phosphor-icons/react'
import { Badge, EmptyState, Field, Modal, StatCard } from './components/ui.tsx'
import { formatDate, formatMoney, formatNumber, t, type Lang } from './lib/i18n.ts'
import {
  documentTypes,
  leaveDays,
  leaveTypes,
  seedDepartments,
  seedDocuments,
  seedEmployees,
  seedLeave,
  todayISO,
  uid,
  type AttendanceRecord,
  type AttendanceStatus,
  type Department,
  type Employee,
  type HRDocument,
  type LeaveRequest,
  type LeaveStatus,
} from './lib/data.ts'

type View = 'dashboard' | 'employees' | 'departments' | 'leave' | 'documents' | 'attendance'

function useStoredState<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage unavailable */
    }
  }, [key, value])
  return [value, setValue]
}

const leaveTone: Record<LeaveStatus, 'amber' | 'green' | 'red'> = {
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
}

export default function App() {
  const [lang, setLang] = useStoredState<Lang>('077-hr-lang', 'en')
  const [employees, setEmployees] = useStoredState<Employee[]>('077-hr-employees', seedEmployees)
  const [departments, setDepartments] = useStoredState<Department[]>('077-hr-departments', seedDepartments)
  const [leave, setLeave] = useStoredState<LeaveRequest[]>('077-hr-leave', seedLeave)
  const [documents, setDocuments] = useStoredState<HRDocument[]>('077-hr-documents', seedDocuments)
  const [attendance, setAttendance] = useStoredState<AttendanceRecord[]>('077-hr-attendance', [] as AttendanceRecord[])
  const [view, setView] = useState<View>('dashboard')
  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('all')
  const [leaveFilter, setLeaveFilter] = useState('all')
  const [attDate, setAttDate] = useState(todayISO())
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({})
  const [draftLoadedFor, setDraftLoadedFor] = useState('')
  const [empOpen, setEmpOpen] = useState(false)
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null)
  const [empForm, setEmpForm] = useState({ name: '', department: '', role: '', email: '', phone: '', startDate: todayISO(), status: 'active' as 'active' | 'onLeave' })
  const [empError, setEmpError] = useState('')
  const [deptOpen, setDeptOpen] = useState(false)
  const [deptForm, setDeptForm] = useState({ name: '', head: '', budget: '' })
  const [deptError, setDeptError] = useState('')
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [leaveForm, setLeaveForm] = useState({ employeeId: '', type: leaveTypes[0], startDate: todayISO(), endDate: todayISO(), reason: '' })
  const [leaveError, setLeaveError] = useState('')
  const [docOpen, setDocOpen] = useState(false)
  const [docForm, setDocForm] = useState({ name: '', employeeId: '', type: documentTypes[0], fileName: '' })
  const [docError, setDocError] = useState('')
  const [docDetail, setDocDetail] = useState<HRDocument | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'employee' | 'department' | 'leave' | 'document'; id: string } | null>(null)
  const [toast, setToast] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 350)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const tr = (key: string) => t(lang, key)
  const employeeById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees])

  const pendingLeave = leave.filter((l) => l.status === 'pending')
  const todayRecords = attendance.filter((r) => r.date === todayISO())
  const presentToday = todayRecords.filter((r) => r.status === 'present').length
  const attendanceRate = todayRecords.length ? Math.round((presentToday / todayRecords.length) * 100) : 0

  const headcount = departments.map((d) => ({
    name: d.name,
    count: employees.filter((e) => e.department === d.name).length,
  }))
  const maxHeadcount = Math.max(1, ...headcount.map((h) => h.count))

  const filteredEmployees = employees.filter((e) => {
    const q = search.trim().toLowerCase()
    return (!q || e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q)) && (deptFilter === 'all' || e.department === deptFilter)
  })

  const filteredLeave = leave.filter((l) => leaveFilter === 'all' || l.status === leaveFilter)

  useEffect(() => {
    if (draftLoadedFor === attDate) return
    const map: Record<string, AttendanceStatus> = {}
    attendance.filter((r) => r.date === attDate).forEach((r) => {
      map[r.employeeId] = r.status
    })
    setDraft(map)
    setDraftLoadedFor(attDate)
  }, [attDate, draftLoadedFor, attendance])

  function saveAttendance() {
    setAttendance((prev) => {
      const kept = prev.filter((r) => r.date !== attDate)
      const next = Object.entries(draft).map(([employeeId, status]) => ({ date: attDate, employeeId, status }))
      return [...kept, ...next]
    })
    setToast(tr('attendance.saved'))
  }

  function saveEmployee() {
    if (!empForm.name.trim() || !empForm.role.trim() || !empForm.department) {
      setEmpError(tr('common.required'))
      return
    }
    const emp: Employee = {
      id: editingEmp?.id ?? uid(),
      name: empForm.name.trim(),
      department: empForm.department,
      role: empForm.role.trim(),
      email: empForm.email.trim(),
      phone: empForm.phone.trim(),
      startDate: empForm.startDate,
      status: empForm.status,
    }
    setEmployees((prev) => (editingEmp ? prev.map((e) => (e.id === editingEmp.id ? emp : e)) : [emp, ...prev]))
    setEmpOpen(false)
    setToast(tr('common.saved'))
  }

  function saveDepartment() {
    const budget = Number(deptForm.budget)
    if (!deptForm.name.trim() || !deptForm.head.trim()) {
      setDeptError(tr('common.required'))
      return
    }
    if (deptForm.budget.trim() !== '' && (Number.isNaN(budget) || budget < 0)) {
      setDeptError(tr('common.mustBeZeroOrMore'))
      return
    }
    const dept: Department = { id: uid(), name: deptForm.name.trim(), head: deptForm.head.trim(), budget: Number.isNaN(budget) ? 0 : budget }
    setDepartments((prev) => [dept, ...prev])
    setDeptOpen(false)
    setToast(tr('common.saved'))
  }

  function saveLeave() {
    if (!leaveForm.employeeId) {
      setLeaveError(tr('common.required'))
      return
    }
    if (leaveDays(leaveForm.startDate, leaveForm.endDate) === 0) {
      setLeaveError(tr('common.mustBeNumber'))
      return
    }
    const req: LeaveRequest = {
      id: uid(),
      employeeId: leaveForm.employeeId,
      type: leaveForm.type,
      startDate: leaveForm.startDate,
      endDate: leaveForm.endDate,
      reason: leaveForm.reason.trim(),
      status: 'pending',
    }
    setLeave((prev) => [req, ...prev])
    setLeaveOpen(false)
    setToast(tr('common.saved'))
  }

  function saveDocument() {
    if (!docForm.name.trim() || !docForm.employeeId) {
      setDocError(tr('common.required'))
      return
    }
    const doc: HRDocument = {
      id: uid(),
      name: docForm.name.trim(),
      employeeId: docForm.employeeId,
      type: docForm.type,
      fileName: docForm.fileName || `${docForm.name.trim().toLowerCase().replaceAll(' ', '-')}.pdf`,
      date: todayISO(),
    }
    setDocuments((prev) => [doc, ...prev])
    setDocOpen(false)
    setToast(tr('common.saved'))
  }

  function confirmDelete() {
    if (!deleteTarget) return
    if (deleteTarget.kind === 'employee') setEmployees((prev) => prev.filter((e) => e.id !== deleteTarget.id))
    if (deleteTarget.kind === 'department') setDepartments((prev) => prev.filter((d) => d.id !== deleteTarget.id))
    if (deleteTarget.kind === 'leave') setLeave((prev) => prev.filter((l) => l.id !== deleteTarget.id))
    if (deleteTarget.kind === 'document') setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id))
    setDeleteTarget(null)
    setToast(tr('common.deleted'))
  }

  const navItems: { id: View; icon: ReactNode }[] = [
    { id: 'dashboard', icon: <SquaresFour size={20} /> },
    { id: 'employees', icon: <Users size={20} /> },
    { id: 'departments', icon: <Buildings size={20} /> },
    { id: 'leave', icon: <CalendarCheck size={20} /> },
    { id: 'documents', icon: <FileText size={20} /> },
    { id: 'attendance', icon: <CalendarCheck size={20} /> },
  ]

  return (
    <div className="min-h-screen flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg">{tr('common.search')}</a>
      <aside className="hidden md:flex flex-col w-64 shrink-0 bg-[#181818] text-white p-4 sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-2 py-4">
          <span className="accent-bg rounded-xl p-2 inline-flex"><Users size={22} /></span>
          <div>
            <p className="text-lg font-semibold">{tr('app.name')}</p>
            <p className="text-xs font-normal text-neutral-400">{tr('app.tagline')}</p>
          </div>
        </div>
        <nav className="flex flex-col gap-2 mt-4" aria-label="Main">
          {navItems.map((item) => (
            <button key={item.id} type="button" className={`nav-item ${view === item.id ? 'nav-item-active' : ''}`} onClick={() => setView(item.id)} aria-current={view === item.id ? 'page' : undefined}>
              {item.icon}
              {tr(`nav.${item.id}`)}
              {item.id === 'leave' && pendingLeave.length > 0 ? (
                <span className="ms-auto bg-red-500 text-white text-xs font-semibold rounded-full px-2 py-0.5">{pendingLeave.length}</span>
              ) : null}
            </button>
          ))}
        </nav>
        <p className="mt-auto text-xs font-normal text-neutral-400 px-2">{tr('app.demo')}</p>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#F5F5F5]/90 backdrop-blur border-b border-neutral-200 px-4 py-4">
          <div className="flex items-center gap-4 max-w-7xl mx-auto">
            <span className="md:hidden accent-bg text-white rounded-xl p-2 inline-flex"><Users size={20} /></span>
            <h1 className="text-2xl font-semibold hidden sm:block">{tr(`nav.${view}`)}</h1>
            <div className="flex-1" />
            <div className="relative hidden sm:block w-64">
              <MagnifyingGlass size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-neutral-400" />
              <input className="input !ps-8" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('app.searchPlaceholder')} aria-label={tr('common.search')} />
            </div>
            <button type="button" className="btn-ghost" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} aria-label={tr('app.language')}>
              <Translate size={18} />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
          </div>
          <nav className="md:hidden flex gap-2 overflow-x-auto mt-4 pb-1" aria-label="Main">
            {navItems.map((item) => (
              <button key={item.id} type="button" className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${view === item.id ? 'accent-bg text-white' : 'bg-white border border-neutral-200'}`} onClick={() => setView(item.id)}>
                {tr(`nav.${item.id}`)}
              </button>
            ))}
          </nav>
        </header>

        <main id="main" className="flex-1 px-4 py-8">
          <div className="max-w-7xl mx-auto">
            {!loaded ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
                {[0, 1, 2, 3].map((i) => <div key={i} className="card p-4 h-24 animate-pulse bg-neutral-100" />)}
              </div>
            ) : view === 'dashboard' ? (
              <div className="flex flex-col gap-4">
                <p className="text-base font-normal text-neutral-500">{tr('dashboard.subtitle')}</p>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard label={tr('dashboard.employees')} value={formatNumber(lang, employees.length)} icon={<Users size={20} />} />
                  <StatCard label={tr('dashboard.departments')} value={formatNumber(lang, departments.length)} icon={<Buildings size={20} />} />
                  <StatCard label={tr('dashboard.pendingLeave')} value={formatNumber(lang, pendingLeave.length)} icon={<CalendarCheck size={20} />} />
                  <StatCard label={tr('attendance.rate')} value={todayRecords.length ? `${formatNumber(lang, attendanceRate)}%` : '—'} icon={<CalendarCheck size={20} />} />
                </div>
                <div className="grid lg:grid-cols-2 gap-4">
                  <section className="card p-4" aria-label={tr('dashboard.headcount')}>
                    <h2 className="text-xl font-semibold mb-4">{tr('dashboard.headcount')}</h2>
                    <ul className="flex flex-col gap-4">
                      {headcount.map((h) => (
                        <li key={h.name}>
                          <div className="flex justify-between text-sm font-medium mb-2"><span>{h.name}</span><span>{formatNumber(lang, h.count)}</span></div>
                          <div className="h-2 rounded-full bg-neutral-100 overflow-hidden"><div className="h-full accent-bg rounded-full" style={{ width: `${Math.round((h.count / maxHeadcount) * 100)}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section className="card p-4" aria-label={tr('leave.title')}>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl font-semibold">{tr('leave.title')}</h2>
                      <button type="button" className="btn-ghost" onClick={() => setView('leave')}>{tr('leave.title')}</button>
                    </div>
                    {pendingLeave.length === 0 ? (
                      <EmptyState title={tr('leave.emptyTitle')} body={tr('leave.emptyBody')} actionLabel={tr('leave.addRequest')} onAction={() => { setLeaveForm({ employeeId: employees[0]?.id ?? '', type: leaveTypes[0], startDate: todayISO(), endDate: todayISO(), reason: '' }); setLeaveError(''); setLeaveOpen(true) }} />
                    ) : (
                      <ul className="flex flex-col divide-y divide-neutral-100">
                        {pendingLeave.map((l) => (
                          <li key={l.id} className="flex flex-wrap items-center gap-4 py-3">
                            <span className="text-sm font-medium flex-1">{employeeById.get(l.employeeId)?.name ?? l.employeeId} · {l.type}</span>
                            <span className="text-sm font-normal text-neutral-500">{formatDate(lang, l.startDate)} – {formatDate(lang, l.endDate)}</span>
                            <button type="button" className="btn-accent" onClick={() => setLeave((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: 'approved' } : x)))}>{tr('leave.approved')}</button>
                            <button type="button" className="btn-ghost" onClick={() => setLeave((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: 'rejected' } : x)))}>{tr('leave.rejected')}</button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            ) : view === 'employees' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-base font-normal text-neutral-500 flex-1">{tr('employees.subtitle')}</p>
                  <button type="button" className="btn-accent" onClick={() => { setEditingEmp(null); setEmpForm({ name: '', department: departments[0]?.name ?? '', role: '', email: '', phone: '', startDate: todayISO(), status: 'active' }); setEmpError(''); setEmpOpen(true) }}><Plus size={18} />{tr('employees.addEmployee')}</button>
                </div>
                <div className="flex flex-wrap gap-4">
                  <select className="input !w-auto" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label={tr('employees.department')}>
                    <option value="all">{tr('common.all')}</option>
                    {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                  </select>
                  {(search || deptFilter !== 'all') && (
                    <button type="button" className="btn-ghost" onClick={() => { setSearch(''); setDeptFilter('all') }}>{tr('common.clearFilters')}</button>
                  )}
                </div>
                {filteredEmployees.length === 0 ? (
                  <EmptyState title={search || deptFilter !== 'all' ? tr('common.noResults') : tr('employees.emptyTitle')} body={search || deptFilter !== 'all' ? tr('common.noResultsBody') : tr('employees.emptyBody')} actionLabel={tr('employees.addEmployee')} onAction={() => { setEditingEmp(null); setEmpForm({ name: '', department: departments[0]?.name ?? '', role: '', email: '', phone: '', startDate: todayISO(), status: 'active' }); setEmpError(''); setEmpOpen(true) }} />
                ) : (
                  <div className="card overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead>
                        <tr className="text-start text-neutral-500 border-b border-neutral-100">
                          <th className="text-start font-medium p-4">{tr('employees.name')}</th>
                          <th className="text-start font-medium p-4">{tr('employees.department')}</th>
                          <th className="text-start font-medium p-4">{tr('employees.role')}</th>
                          <th className="text-start font-medium p-4">{tr('employees.email')}</th>
                          <th className="text-start font-medium p-4">{tr('employees.status')}</th>
                          <th className="text-start font-medium p-4">{tr('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEmployees.map((e) => (
                          <tr key={e.id} className="border-b border-neutral-100 last:border-0">
                            <td className="p-4 font-medium">{e.name}</td>
                            <td className="p-4">{e.department}</td>
                            <td className="p-4">{e.role}</td>
                            <td className="p-4">{e.email}</td>
                            <td className="p-4"><Badge tone={e.status === 'active' ? 'green' : 'amber'}>{tr(`employees.${e.status}`)}</Badge></td>
                            <td className="p-4">
                              <div className="flex gap-2">
                                <button type="button" className="btn-ghost !p-2" onClick={() => { setEditingEmp(e); setEmpForm({ name: e.name, department: e.department, role: e.role, email: e.email, phone: e.phone, startDate: e.startDate, status: e.status }); setEmpError(''); setEmpOpen(true) }} aria-label={tr('common.edit')}><PencilSimple size={16} /></button>
                                <button type="button" className="btn-ghost !p-2" onClick={() => setDeleteTarget({ kind: 'employee', id: e.id })} aria-label={tr('common.delete')}><Trash size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : view === 'departments' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-base font-normal text-neutral-500 flex-1">{tr('departments.subtitle')}</p>
                  <button type="button" className="btn-accent" onClick={() => { setDeptForm({ name: '', head: '', budget: '' }); setDeptError(''); setDeptOpen(true) }}><Plus size={18} />{tr('departments.addDepartment')}</button>
                </div>
                {departments.length === 0 ? (
                  <EmptyState title={tr('departments.emptyTitle')} body={tr('departments.emptyBody')} actionLabel={tr('departments.addDepartment')} onAction={() => { setDeptForm({ name: '', head: '', budget: '' }); setDeptError(''); setDeptOpen(true) }} />
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {departments.map((d) => (
                      <article key={d.id} className="card p-4">
                        <div className="flex items-center gap-4">
                          <p className="text-lg font-semibold flex-1">{d.name}</p>
                          <button type="button" className="btn-ghost !p-2" onClick={() => setDeleteTarget({ kind: 'department', id: d.id })} aria-label={tr('common.delete')}><Trash size={16} /></button>
                        </div>
                        <p className="text-sm font-normal text-neutral-500 mt-2">{tr('departments.head')}: {d.head}</p>
                        <p className="text-sm font-normal text-neutral-500">{tr('departments.budget')}: {formatMoney(lang, d.budget)}</p>
                        <p className="text-sm font-semibold mt-2">{formatNumber(lang, employees.filter((e) => e.department === d.name).length)} {tr('departments.members')}</p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : view === 'leave' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-base font-normal text-neutral-500 flex-1">{tr('leave.subtitle')}</p>
                  <button type="button" className="btn-accent" onClick={() => { setLeaveForm({ employeeId: employees[0]?.id ?? '', type: leaveTypes[0], startDate: todayISO(), endDate: todayISO(), reason: '' }); setLeaveError(''); setLeaveOpen(true) }}><Plus size={18} />{tr('leave.addRequest')}</button>
                </div>
                <div className="flex flex-wrap gap-4">
                  <select className="input !w-auto" value={leaveFilter} onChange={(e) => setLeaveFilter(e.target.value)} aria-label={tr('leave.status')}>
                    <option value="all">{tr('common.all')}</option>
                    <option value="pending">{tr('leave.pending')}</option>
                    <option value="approved">{tr('leave.approved')}</option>
                    <option value="rejected">{tr('leave.rejected')}</option>
                  </select>
                  {leaveFilter !== 'all' && (
                    <button type="button" className="btn-ghost" onClick={() => setLeaveFilter('all')}>{tr('common.clearFilters')}</button>
                  )}
                </div>
                {filteredLeave.length === 0 ? (
                  <EmptyState title={tr('leave.emptyTitle')} body={tr('leave.emptyBody')} actionLabel={tr('leave.addRequest')} onAction={() => { setLeaveForm({ employeeId: employees[0]?.id ?? '', type: leaveTypes[0], startDate: todayISO(), endDate: todayISO(), reason: '' }); setLeaveError(''); setLeaveOpen(true) }} />
                ) : (
                  <div className="card overflow-x-auto">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead>
                        <tr className="text-start text-neutral-500 border-b border-neutral-100">
                          <th className="text-start font-medium p-4">{tr('leave.employee')}</th>
                          <th className="text-start font-medium p-4">{tr('leave.type')}</th>
                          <th className="text-start font-medium p-4">{tr('leave.startDate')}</th>
                          <th className="text-start font-medium p-4">{tr('leave.endDate')}</th>
                          <th className="text-start font-medium p-4">{tr('leave.days')}</th>
                          <th className="text-start font-medium p-4">{tr('leave.status')}</th>
                          <th className="text-start font-medium p-4">{tr('common.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredLeave.map((l) => (
                          <tr key={l.id} className="border-b border-neutral-100 last:border-0">
                            <td className="p-4 font-medium">{employeeById.get(l.employeeId)?.name ?? l.employeeId}</td>
                            <td className="p-4">{l.type}</td>
                            <td className="p-4">{formatDate(lang, l.startDate)}</td>
                            <td className="p-4">{formatDate(lang, l.endDate)}</td>
                            <td className="p-4">{formatNumber(lang, leaveDays(l.startDate, l.endDate))}</td>
                            <td className="p-4"><Badge tone={leaveTone[l.status]}>{tr(`leave.${l.status}`)}</Badge></td>
                            <td className="p-4">
                              <div className="flex gap-2">
                                {l.status === 'pending' && (
                                  <>
                                    <button type="button" className="btn-accent !py-1" onClick={() => setLeave((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: 'approved' } : x)))}>{tr('leave.approved')}</button>
                                    <button type="button" className="btn-ghost !py-1" onClick={() => setLeave((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: 'rejected' } : x)))}>{tr('leave.rejected')}</button>
                                  </>
                                )}
                                <button type="button" className="btn-ghost !p-2" onClick={() => setDeleteTarget({ kind: 'leave', id: l.id })} aria-label={tr('common.delete')}><Trash size={16} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : view === 'documents' ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-base font-normal text-neutral-500 flex-1">{tr('documents.subtitle')}</p>
                  <button type="button" className="btn-accent" onClick={() => { setDocForm({ name: '', employeeId: employees[0]?.id ?? '', type: documentTypes[0], fileName: '' }); setDocError(''); setDocOpen(true) }}><Plus size={18} />{tr('documents.addDocument')}</button>
                </div>
                {documents.length === 0 ? (
                  <EmptyState title={tr('documents.emptyTitle')} body={tr('documents.emptyBody')} actionLabel={tr('documents.addDocument')} onAction={() => { setDocForm({ name: '', employeeId: employees[0]?.id ?? '', type: documentTypes[0], fileName: '' }); setDocError(''); setDocOpen(true) }} />
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {documents.map((d) => (
                      <article key={d.id} className="card p-4">
                        <div className="flex items-start gap-4">
                          <span className="accent-soft-bg accent-text rounded-lg p-2 inline-flex"><FileText size={20} /></span>
                          <div className="flex-1 min-w-0">
                            <p className="text-base font-semibold">{d.name}</p>
                            <p className="text-sm font-normal text-neutral-500">{employeeById.get(d.employeeId)?.name ?? d.employeeId}</p>
                            <p className="text-xs font-normal text-neutral-500 mt-1">{d.type} · {formatDate(lang, d.date)}</p>
                          </div>
                        </div>
                        <div className="flex gap-2 mt-4">
                          <button type="button" className="btn-ghost" onClick={() => setDocDetail(d)}>{tr('documents.fileName')}</button>
                          <button type="button" className="btn-ghost !p-2 ms-auto" onClick={() => setDeleteTarget({ kind: 'document', id: d.id })} aria-label={tr('common.delete')}><Trash size={16} /></button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-base font-normal text-neutral-500 flex-1">{tr('attendance.subtitle')}</p>
                  <input type="date" className="input !w-auto" value={attDate} onChange={(e) => setAttDate(e.target.value)} aria-label={tr('attendance.date')} />
                  <button type="button" className="btn-ghost" onClick={() => setDraft(Object.fromEntries(employees.map((e) => [e.id, 'present' as AttendanceStatus])))}>{tr('attendance.markAll')}</button>
                  <button type="button" className="btn-accent" onClick={saveAttendance}>{tr('attendance.save')}</button>
                </div>
                <div className="card overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="text-start text-neutral-500 border-b border-neutral-100">
                        <th className="text-start font-medium p-4">{tr('employees.name')}</th>
                        <th className="text-start font-medium p-4">{tr('employees.department')}</th>
                        <th className="text-start font-medium p-4">{tr('attendance.present')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((e) => (
                        <tr key={e.id} className="border-b border-neutral-100 last:border-0">
                          <td className="p-4 font-medium">{e.name}</td>
                          <td className="p-4">{e.department}</td>
                          <td className="p-4">
                            <div className="flex gap-2">
                              {(['present', 'absent', 'late'] as AttendanceStatus[]).map((st) => (
                                <button key={st} type="button" className={draft[e.id] === st ? 'btn-accent' : 'btn-ghost'} onClick={() => setDraft((prev) => ({ ...prev, [e.id]: st }))}>
                                  {tr(`attendance.${st}`)}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </main>
        <footer className="px-4 py-4 text-center text-xs font-normal text-neutral-500">{tr('app.name')} · {tr('app.demo')}</footer>
      </div>

      {empOpen && (
        <Modal title={editingEmp ? tr('employees.editEmployee') : tr('employees.addEmployee')} onClose={() => setEmpOpen(false)}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); saveEmployee() }}>
            <Field label={tr('employees.name')} error={empError}>
              <input className={`input ${empError ? 'input-error' : ''}`} value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={tr('employees.department')}>
                <select className="input" value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}>
                  <option value="">{tr('common.all')}</option>
                  {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
              </Field>
              <Field label={tr('employees.role')}>
                <input className="input" value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={tr('employees.email')}>
                <input className="input" type="email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} />
              </Field>
              <Field label={tr('employees.phone')}>
                <input className="input" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={tr('employees.startDate')}>
                <input className="input" type="date" value={empForm.startDate} onChange={(e) => setEmpForm({ ...empForm, startDate: e.target.value })} />
              </Field>
              <Field label={tr('employees.status')}>
                <select className="input" value={empForm.status} onChange={(e) => setEmpForm({ ...empForm, status: e.target.value as 'active' | 'onLeave' })}>
                  <option value="active">{tr('employees.active')}</option>
                  <option value="onLeave">{tr('employees.onLeave')}</option>
                </select>
              </Field>
            </div>
            <div className="flex gap-4 justify-end">
              <button type="button" className="btn-ghost" onClick={() => setEmpOpen(false)}>{tr('common.cancel')}</button>
              <button type="submit" className="btn-accent">{tr('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {deptOpen && (
        <Modal title={tr('departments.addDepartment')} onClose={() => setDeptOpen(false)}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); saveDepartment() }}>
            <Field label={tr('departments.name')} error={deptError}>
              <input className={`input ${deptError ? 'input-error' : ''}`} value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} />
            </Field>
            <Field label={tr('departments.head')}>
              <input className="input" value={deptForm.head} onChange={(e) => setDeptForm({ ...deptForm, head: e.target.value })} />
            </Field>
            <Field label={tr('departments.budget')}>
              <input className="input" type="number" min="0" step="1" value={deptForm.budget} onChange={(e) => setDeptForm({ ...deptForm, budget: e.target.value })} />
            </Field>
            <div className="flex gap-4 justify-end">
              <button type="button" className="btn-ghost" onClick={() => setDeptOpen(false)}>{tr('common.cancel')}</button>
              <button type="submit" className="btn-accent">{tr('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {leaveOpen && (
        <Modal title={tr('leave.addRequest')} onClose={() => setLeaveOpen(false)}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); saveLeave() }}>
            <Field label={tr('leave.employee')} error={leaveError}>
              <select className="input" value={leaveForm.employeeId} onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}>
                <option value="">{tr('common.all')}</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
            <Field label={tr('leave.type')}>
              <select className="input" value={leaveForm.type} onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value })}>
                {leaveTypes.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={tr('leave.startDate')}>
                <input className="input" type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} />
              </Field>
              <Field label={tr('leave.endDate')}>
                <input className="input" type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} />
              </Field>
            </div>
            <Field label={tr('leave.reason')}>
              <input className="input" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
            </Field>
            <div className="flex gap-4 justify-end">
              <button type="button" className="btn-ghost" onClick={() => setLeaveOpen(false)}>{tr('common.cancel')}</button>
              <button type="submit" className="btn-accent">{tr('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {docOpen && (
        <Modal title={tr('documents.addDocument')} onClose={() => setDocOpen(false)}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); saveDocument() }}>
            <Field label={tr('documents.addDocument')} error={docError}>
              <input className={`input ${docError ? 'input-error' : ''}`} value={docForm.name} onChange={(e) => setDocForm({ ...docForm, name: e.target.value })} />
            </Field>
            <Field label={tr('documents.employee')}>
              <select className="input" value={docForm.employeeId} onChange={(e) => setDocForm({ ...docForm, employeeId: e.target.value })}>
                <option value="">{tr('common.all')}</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </Field>
            <Field label={tr('documents.type')}>
              <select className="input" value={docForm.type} onChange={(e) => setDocForm({ ...docForm, type: e.target.value })}>
                {documentTypes.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </Field>
            <Field label={tr('documents.chooseFile')}>
              <input
                className="input"
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setDocForm((prev) => ({ ...prev, fileName: file.name }))
                }}
              />
              <span className="text-xs font-normal text-neutral-500 mt-1 block">{docForm.fileName || tr('documents.noFile')}</span>
            </Field>
            <div className="flex gap-4 justify-end">
              <button type="button" className="btn-ghost" onClick={() => setDocOpen(false)}>{tr('common.cancel')}</button>
              <button type="submit" className="btn-accent">{tr('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {docDetail && (
        <Modal title={docDetail.name} onClose={() => setDocDetail(null)}>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><dt className="font-medium text-neutral-500">{tr('documents.employee')}</dt><dd className="font-semibold">{employeeById.get(docDetail.employeeId)?.name ?? docDetail.employeeId}</dd></div>
            <div className="flex justify-between"><dt className="font-medium text-neutral-500">{tr('documents.type')}</dt><dd className="font-semibold">{docDetail.type}</dd></div>
            <div className="flex justify-between"><dt className="font-medium text-neutral-500">{tr('documents.fileName')}</dt><dd className="font-semibold">{docDetail.fileName}</dd></div>
            <div className="flex justify-between"><dt className="font-medium text-neutral-500">{tr('attendance.date')}</dt><dd className="font-semibold">{formatDate(lang, docDetail.date)}</dd></div>
          </dl>
          <div className="flex gap-4 justify-end mt-4">
            <button type="button" className="btn-ghost" onClick={() => setDocDetail(null)}>{tr('common.close')}</button>
          </div>
        </Modal>
      )}

      {deleteTarget && (
        <Modal title={tr('common.confirmDelete')} onClose={() => setDeleteTarget(null)}>
          <p className="text-sm font-normal text-neutral-500 mb-4">{tr('common.confirmDeleteBody')}</p>
          <div className="flex gap-4 justify-end">
            <button type="button" className="btn-ghost" onClick={() => setDeleteTarget(null)}>{tr('common.cancel')}</button>
            <button type="button" className="btn-danger" onClick={confirmDelete}>{tr('common.yesDelete')}</button>
          </div>
        </Modal>
      )}

      {toast && (
        <div className="fixed bottom-4 start-1/2 -translate-x-1/2 z-50 bg-[#181818] text-white text-sm font-medium px-4 py-2 rounded-full" role="status">{toast}</div>
      )}
    </div>
  )
}
