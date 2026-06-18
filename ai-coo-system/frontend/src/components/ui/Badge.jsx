const variantMap = {
  blue:   'badge-blue',
  green:  'badge-green',
  yellow: 'badge-yellow',
  red:    'badge-red',
  purple: 'badge-purple',
  gray:   'badge-gray',
};

const priorityVariant = { low: 'blue', medium: 'yellow', high: 'red', urgent: 'red' };
const statusVariant   = { todo: 'gray', in_progress: 'blue', review: 'yellow', done: 'green', cancelled: 'gray' };

export default function Badge({ children, variant = 'gray', className = '' }) {
  return (
    <span className={`${variantMap[variant] || 'badge-gray'} ${className}`}>
      {children}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const labels = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
  return <Badge variant={priorityVariant[priority] || 'gray'}>{labels[priority] || priority}</Badge>;
}

export function StatusBadge({ status }) {
  const labels = {
    todo: 'To Do', in_progress: 'In Progress', review: 'Review',
    done: 'Done', cancelled: 'Cancelled',
    uploading: 'Uploading', processing: 'Processing', ready: 'Ready', failed: 'Failed',
  };
  return <Badge variant={statusVariant[status] || 'gray'}>{labels[status] || status}</Badge>;
}
