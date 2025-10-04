import CoursesAdminPanel from '../../components/CoursesAdminPanel';
import AdminAuth from '../../components/AdminAuth';

export default function AdminPage() {
  return (
    <AdminAuth>
      <CoursesAdminPanel />
    </AdminAuth>
  );
}