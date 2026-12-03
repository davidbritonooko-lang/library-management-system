import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Trash2 } from 'lucide-react';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function ReadingListPage() {
  const { books, removeBook, clearList } = useReadingList();
  return <main className="feature-page">
    <div className="eyebrow"><span className="eyebrow-line" /> YOUR PERSONAL COLLECTION</div>
    <div className="feature-heading"><div><h1>Your reading <em>list.</em></h1><p>Keep the books you want to come back to in one place.</p></div>{books.length > 0 && <button className="outline-button" type="button" onClick={clearList}><Trash2 size={14} /> Clear list</button>}</div>
    {books.length === 0 ? <section className="feature-empty"><BookOpen size={30} /><h2>Your shelf is waiting.</h2><p>Add books from the catalog and they will appear here.</p><Link className="primary-button" to="/#catalog">Explore the collection <ArrowRight size={15} /></Link></section> : <div className="saved-book-list">{books.map((book) => <article className="saved-book" key={book.id}><div className="saved-book-cover" aria-hidden="true"><BookOpen size={23} /></div><div className="saved-book-info"><span>{book.genre?.name || 'Library collection'}</span><h2>{book.title}</h2><p>{book.author}</p></div><div className="saved-book-actions"><Link className="text-button" to={'/books/' + book.id}>View book <ArrowRight size={14} /></Link><button className="icon-button" type="button" onClick={() => removeBook(book.id)} aria-label={'Remove ' + book.title + ' from reading list'}><Trash2 size={16} /></button></div></article>)}</div>}
  </main>;
}
