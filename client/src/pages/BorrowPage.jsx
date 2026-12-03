import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';

export default function BorrowPage() {
  const { id } = useParams();
  return <main className="feature-page"><Link className="back-link" to={'/books/' + id}><ArrowLeft size={15} /> Back to book</Link><section className="feature-empty"><BookOpen size={30} /><h1>Borrowing request</h1><p>Your account is signed in. The current API does not yet provide a borrowing endpoint, so a request cannot be submitted.</p><Link className="primary-button" to={'/books/' + id}>Return to book details</Link></section></main>;
}
