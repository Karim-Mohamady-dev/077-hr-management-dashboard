export interface Employee {
  id: string
  name: string
  department: string
  role: string
  email: string
  phone: string
  startDate: string
  status: 'active' | 'onLeave'
}

export interface Department {
  id: string
  name: string
  head: string
  budget: number
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected'

export interface LeaveRequest {
  id: string
  employeeId: string
  type: string
  startDate: string
  endDate: string
  reason: string
  status: LeaveStatus
}

export interface HRDocument {
  id: string
  name: string
  employeeId: string
  type: string
  fileName: string
  date: string
}

export type AttendanceStatus = 'present' | 'absent' | 'late'

export interface AttendanceRecord {
  date: string
  employeeId: string
  status: AttendanceStatus
}

export const leaveTypes = ['Annual leave', 'Sick leave', 'Personal leave', 'Remote work']
export const documentTypes = ['Contract', 'ID copy', 'Certificate', 'Other']

export const seedDepartments: Department[] = [
  { id: 'd1', name: 'Engineering', head: 'Omar Hassan', budget: 480000 },
  { id: 'd2', name: 'Design', head: 'Sara Adel', budget: 210000 },
  { id: 'd3', name: 'Sales', head: 'Karim Nabil', budget: 260000 },
  { id: 'd4', name: 'Operations', head: 'Laila Mostafa', budget: 190000 },
]

export const seedEmployees: Employee[] = [
  { id: 'e1', name: 'Omar Hassan', department: 'Engineering', role: 'Engineering manager', email: 'omar.hassan@peoplewise.co', phone: '01033334441', startDate: '2023-02-01', status: 'active' },
  { id: 'e2', name: 'Sara Adel', department: 'Design', role: 'Design lead', email: 'sara.adel@peoplewise.co', phone: '01033334442', startDate: '2023-05-14', status: 'active' },
  { id: 'e3', name: 'Karim Nabil', department: 'Sales', role: 'Account executive', email: 'karim.nabil@peoplewise.co', phone: '01033334443', startDate: '2024-01-08', status: 'active' },
  { id: 'e4', name: 'Laila Mostafa', department: 'Operations', role: 'Operations lead', email: 'laila.mostafa@peoplewise.co', phone: '01033334444', startDate: '2022-09-20', status: 'onLeave' },
  { id: 'e5', name: 'Ahmed Samir', department: 'Engineering', role: 'Frontend developer', email: 'ahmed.samir@peoplewise.co', phone: '01033334445', startDate: '2024-06-03', status: 'active' },
  { id: 'e6', name: 'Nour Khaled', department: 'Design', role: 'Product designer', email: 'nour.khaled@peoplewise.co', phone: '01033334446', startDate: '2024-11-11', status: 'active' },
]

export const seedLeave: LeaveRequest[] = [
  { id: 'l1', employeeId: 'e4', type: 'Annual leave', startDate: '2026-11-24', endDate: '2026-11-28', reason: 'Family trip', status: 'approved' },
  { id: 'l2', employeeId: 'e3', type: 'Sick leave', startDate: '2026-11-25', endDate: '2026-11-26', reason: 'Flu', status: 'pending' },
  { id: 'l3', employeeId: 'e6', type: 'Annual leave', startDate: '2026-12-01', endDate: '2026-12-05', reason: 'Holiday', status: 'pending' },
  { id: 'l4', employeeId: 'e5', type: 'Remote work', startDate: '2026-11-20', endDate: '2026-11-21', reason: 'Home office', status: 'approved' },
]

export const seedDocuments: HRDocument[] = [
  { id: 'doc1', name: 'Employment contract', employeeId: 'e1', type: 'Contract', fileName: 'omar-hassan-contract.pdf', date: '2023-02-01' },
  { id: 'doc2', name: 'National ID copy', employeeId: 'e2', type: 'ID copy', fileName: 'sara-adel-id.pdf', date: '2023-05-14' },
  { id: 'doc3', name: 'Design certificate', employeeId: 'e6', type: 'Certificate', fileName: 'nour-khaled-certificate.pdf', date: '2024-11-11' },
]

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function leaveDays(start: string, end: string): number {
  const a = new Date(start).getTime()
  const b = new Date(end).getTime()
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0
  return Math.round((b - a) / 86400000) + 1
}
