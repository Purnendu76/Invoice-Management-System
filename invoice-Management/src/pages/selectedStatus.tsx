import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import {
  Container,
  Title,
  Table,
  Badge,
  Button,
  Group,
  Text,
  LoadingOverlay,
  Stack,
  Grid,
  Card,
  Box,
  Pagination,
} from "@mantine/core";
import { IconArrowLeft, IconDownload } from "@tabler/icons-react";
import axios from "axios";
import Cookies from "js-cookie";
import { notifyError, notifySuccess } from "../lib/utils/notify";
import * as XLSX from "xlsx";
import DashboardFilters from "../components/DashboardFilters";

function getFinancialYearOptions(currentYear = 2025, count = 5) {
  const options = [{ value: 'all', label: 'Select Financial Year', range: null }];
  for (let i = 0; i < count; i++) {
    const startYear = currentYear - i;
    const endYear = startYear + 1;
    const label = `FY ${startYear}-${String(endYear).slice(-2)}`;
    const range = [
      new Date(`${startYear}-04-01T00:00:00.000Z`),
      new Date(`${endYear}-03-31T23:59:59.999Z`)
    ];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    options.push({ value: `${startYear}-${endYear}`, label, range } as any);
  }
  return options;
}
const financialYearOptions = getFinancialYearOptions(2025, 5);

interface InvoiceData {
  id: string;
  project: string | string[];
  invoiceNumber: string;
  invoiceDate: string;
  submissionDate: string;
  totalAmount: number;
  amountPaidByClient: number;
  balance: number;
  mybillCategory: string;
  status: string;
}

// Helpers
function formatDateToLong(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return "-";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "-";
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "long" });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

// Format rupee values
const formatMoney = (val: number | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function SelectedStatus() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const statusParam = searchParams.get("status");
  const projectParam = searchParams.get("project");
  const stateParam = searchParams.get("state");
  const financialYearParam = searchParams.get("financialYear");
  const dateRangeParam = searchParams.get("dateRange");

  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Refactored State for DashboardFilters
  const [project, setProject] = useState(projectParam || 'All Projects');
  const [state, setState] = useState(stateParam || 'All States');
  const [financialYear, setFinancialYear] = useState(financialYearParam || 'all');
  const [statusFilter, setStatusFilter] = useState<string[]>(statusParam ? [statusParam] : ['all']);
  
  const initialDateRange: [Date | null, Date | null] = useMemo(() => {
    if (dateRangeParam) {
      const parts = dateRangeParam.split(',');
      if (parts.length === 2) {
        const start = new Date(parts[0]);
        const end = new Date(parts[1]);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
          return [start, end];
        }
      }
    }
    return [null, null];
  }, [dateRangeParam]);

  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>(initialDateRange);

  // Derived Options
  const projectOptions = Array.from(new Set(invoices.flatMap(inv => Array.isArray(inv.project) ? inv.project : inv.project ? [inv.project] : []))).sort().map(p => String(p));
  const stateOptions = Array.from(new Set(invoices.map((inv: any) => inv.state).filter(Boolean))).sort().map(s => String(s));
  const statusOptionsList = [{ value: 'all', label: 'Status' }, ...['Paid', 'Cancelled', 'Under process', 'Credit Note Issued'].map(s => ({ value: s, label: s }))];

  // Bill Category State
  const billCategoryParam = searchParams.get("billCategory") || "";
  const [billCategory, setBillCategory] = useState(billCategoryParam);
  const billCategoryOptions = ['', 'Service', 'Supply', 'ROW', 'AMC', 'Restoration Service', 'Restoration Supply', 'Restoration Row', 'Spares', 'Training'];

  // Derived: Is Filter Active
  const isFilterActive = (
    project !== 'All Projects' ||
    state !== 'All States' ||
    financialYear !== 'all' ||
    billCategory !== '' ||
    (statusFilter.length > 0 && statusFilter[0] !== 'all') ||
    (dateRange[0] !== null)
  );

  const handleClearFilters = () => {
    setProject('All Projects');
    setState('All States');
    setFinancialYear('all');
    setStatusFilter(['all']);
    setDateRange([null, null]);
    setBillCategory('');
  };


  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const token = Cookies.get("token");
        const res = await axios.get("/api/v1/invoices", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const allInvoices = Array.isArray(res.data) ? res.data : [];
        setInvoices(
          allInvoices.sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime())
        );
      } catch (error) {
        console.error("Error fetching details:", error);
        notifyError("Failed to load invoice details");
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);

  // --- Filtered Invoices (applies all filters) ---
  const filteredInvoices = useMemo(() => {
    return invoices
      .filter((inv) => {
        let match = true;

        // Project Filter
        if (project !== 'All Projects') {
           const p = project.toLowerCase();
           if (Array.isArray(inv.project)) {
             if (!inv.project.some((ip: any) => String(ip).toLowerCase() === p)) match = false;
           } else {
             if (String(inv.project || '').toLowerCase() !== p) match = false;
           }
        }

        // State Filter
        // Note: InvoiceData interface didn't have 'state', but assuming API returns it or we treat it as any.
        // If strict type needed, we might need to update Interface or cast.
        if (state !== 'All States' && (inv as any).state !== state) match = false;
        
        // Bill Category Filter
        if (billCategory && inv.mybillCategory !== billCategory) match = false;

        // Status Filter
        if (!(statusFilter.includes('all') || statusFilter.length === 0)) {
          const invStatus = String(inv.status || '').trim();
          if (!statusFilter.some(s => s.toLowerCase() === invStatus.toLowerCase())) match = false;
        }

        // Financial Year Filter
        if (financialYear !== 'all') {
             // eslint-disable-next-line @typescript-eslint/no-explicit-any
             const fy = financialYearOptions.find(opt => opt.value === financialYear) as any;
             if (fy && fy.range) {
               const range = fy.range as Date[];
               const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
               if (!invDate || isNaN(invDate)) {
                    match = false; 
               } else {
                   if (invDate < range[0].getTime() || invDate > range[1].getTime()) match = false;
               }
             }
        }

        // Date Range Filter
        if (dateRange[0] && dateRange[1]) {
          const invDate = inv.invoiceDate ? new Date(inv.invoiceDate) : null;
          if (!invDate || isNaN(invDate.getTime())) {
              // fail
          } else {
              const start = new Date(dateRange[0]);
              start.setHours(0, 0, 0, 0);
              const end = new Date(dateRange[1]);
              end.setHours(23, 59, 59, 999);
              if (invDate < start || invDate > end) match = false;
           }
        }

        return match;
      })
      .slice()
      .sort((a, b) => b.invoiceDate && a.invoiceDate ? new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime() : 0);
  }, [invoices, project, state, financialYear, statusFilter, dateRange, billCategory]);

  const handleExport = () => {
    try {
      const exportData = (filteredInvoices || []).map((inv: any) => ({
        "Project": Array.isArray(inv.project) ? inv.project.join(", ") : inv.project ?? "",
        "Mode of Project": inv.modeOfProject ?? "",
        "State": inv.state ?? "",
        "MyBill Category": inv.mybillCategory ?? "",
        "Milestone": inv.milestone ?? "",
        "Invoice Number": inv.invoiceNumber ?? "",
        "Invoice Date": inv.invoiceDate ? formatDateToLong(inv.invoiceDate) : "",
        "Submission Date": inv.submissionDate ? formatDateToLong(inv.submissionDate) : "",
        "Invoice Basic Amount": inv.invoiceBasicAmount ?? 0,
        "GST Percentage": inv.gstPercentage ?? "",
        "Invoice GST Amount": inv.invoiceGstAmount ?? 0,
        "Total Amount": inv.totalAmount ?? 0,
        "Passed Amount By Client": inv.passedAmountByClient ?? 0,
        "Retention": inv.retention ?? 0,
        "GST Withheld": inv.gstWithheld ?? 0,
        "TDS": inv.tds ?? 0,
        "GST TDS": inv.gstTds ?? 0,
        "BOCW": inv.bocw ?? 0,
        "Low Depth Deduction": inv.lowDepthDeduction ?? 0,
        "LD": inv.ld ?? 0,
        "SLA Penalty": inv.slaPenalty ?? 0,
        "Penalty": inv.penalty ?? 0,
        "Other Deduction": inv.otherDeduction ?? 0,
        "Total Deduction": inv.totalDeduction ?? 0,
        "Net Payable": inv.netPayable ?? 0,
        "Status": inv.status ?? "",
        "Amount Paid By Client": inv.amountPaidByClient ?? 0,
        "Payment Date": inv.paymentDate ? formatDateToLong(inv.paymentDate) : "",
        "Balance": inv.balance ?? 0,
        "Remarks": inv.remarks ?? "",
        "Invoice Copy Path": inv.invoice_copy_path ?? "",
        "Proof Of Submission Path": inv.proof_of_submission_path ?? "",
        "Supporting Docs Path": inv.supporting_docs_path ?? "",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Invoices");
      const filename = `selected_status_invoices_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, filename);
      notifySuccess(`Exported ${exportData.length} invoice(s)`);
    } catch (error) {
      console.error("Export failed", error);
      notifyError("Failed to export invoices");
    }
  };

  // Update URL query params on filter change
  useEffect(() => {
    const params = new URLSearchParams();
    if (project !== 'All Projects') params.set("project", project);
    if (state !== 'All States') params.set("state", state);
    if (statusFilter.length > 0 && statusFilter[0] !== 'all') params.set("status", statusFilter[0]);
    if (financialYear !== 'all') params.set("financialYear", financialYear);
    if (billCategory) params.set("billCategory", billCategory);
    if (dateRange[0] && dateRange[1]) {
        params.set("dateRange", `${dateRange[0].toISOString()},${dateRange[1].toISOString()}`);
    }
    navigate(`?${params.toString()}`, { replace: true });
  }, [project, state, statusFilter, financialYear, dateRange, billCategory, navigate]);

  // --- Summary Card Data ---
  const summary = useMemo(() => {
    let totalAmount = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    filteredInvoices.forEach(inv => {
      totalAmount += Number(inv.totalAmount || 0);
      totalPaid += Number(inv.amountPaidByClient || 0);
      totalBalance += Number(inv.balance || 0);
    });
    return { totalAmount, totalPaid, totalBalance, count: filteredInvoices.length };
  }, [filteredInvoices]);

  // --- Pagination ---
  const [activePage, setPage] = useState(1);
  const itemsPerPage = 30;

  useEffect(() => {
    setPage(1);
  }, [project, state, financialYear, statusFilter, dateRange]);

  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);
  const paginatedInvoices = filteredInvoices.slice((activePage - 1) * itemsPerPage, activePage * itemsPerPage);

  const visibleInvoices = paginatedInvoices;

  return (
    <Container size="2xl" py="xs">
      <LoadingOverlay visible={loading} />
      <Stack gap="xs">
        {/* Header Section */}
        {/* Header Section */}
        <Group justify="space-between" mb="md">
          <Stack gap={5}>
            <Title order={2}>
              {project !== 'All Projects' ? `${project} - ` : ""}
              {(statusFilter.length === 1 && statusFilter[0] !== 'all') ? `${statusFilter[0]} ` : "All"} Invoices
                 {/* <Text c="dimmed" size="sm">
            manage all invoices with a pending balance. Use the filters to refine the results.
          </Text> */}
            </Title>
            <Text size="sm" c="dimmed" fw={500}>Number of invoices available : {summary.count}</Text>
          </Stack>
          <Button
            variant="light"
            color="gray"
            leftSection={<IconArrowLeft size={18} />}
            onClick={() => navigate('/dashboard-2')}
          >
            Back to Dashboard
          </Button>
        </Group>
          <Group gap="sm">
            {/* <TextInput
              placeholder="Search invoice number..."
              leftSection={<IconSearch size={16} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              style={{ width: "200px" }}
            /> */}
            <DashboardFilters
              project={project}
              setProject={setProject}
              projectOptions={['All Projects', ...projectOptions]}
              state={state}
              setState={setState}
              stateOptions={['All States', ...stateOptions]}
              financialYear={financialYear}
              setFinancialYear={setFinancialYear}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              financialYearOptions={financialYearOptions as any}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              statusOptionsList={statusOptionsList}
              dateRange={dateRange}
              setDateRange={setDateRange}
              isFilterActive={isFilterActive}
              onClearFilters={handleClearFilters}
              noWrap
              billCategory={billCategory}
              setBillCategory={setBillCategory}
              billCategoryOptions={billCategoryOptions}
            />
            <Button variant="outline" onClick={handleExport} leftSection={<IconDownload size={14} />}>
                Export
            </Button>
          </Group>


        {/* Top Row: Summary Cards + Top 5 Invoices Card */}
        <Grid gutter="md">
            {/* 4. Total Invoices Count */}
          <Grid.Col span={{ base: 12, md: 3 }}>
            <Card shadow="sm" radius="md" withBorder p="md">
              <Stack gap={0}>
                 <Text size="xs" c="dimmed" fw={700} tt="uppercase">Total Invoices</Text>
                 <Text size="xl" fw={700} c="#ab03ff">{summary.count}</Text>
              </Stack>
            </Card>
          </Grid.Col>
          {/* 1. Total Amount */}
          <Grid.Col span={{ base: 12, md: 3 }}>
            <Card shadow="sm" radius="md" withBorder p="md">
              <Stack gap={0}>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">Total Amount</Text>
                <Text size="xl" fw={700} c="blue">₹{formatMoney(summary.totalAmount)}</Text>
              </Stack>
            </Card>
          </Grid.Col>
          
          {/* 2. Total Paid */}
          <Grid.Col span={{ base: 12, md: 3 }}>
            <Card shadow="sm" radius="md" withBorder p="md">
              <Stack gap={0}>
                 <Text size="xs" c="dimmed" fw={700} tt="uppercase">Total Paid</Text>
                 <Text size="xl" fw={700} c="green">₹{formatMoney(summary.totalPaid)}</Text>
              </Stack>
            </Card>
          </Grid.Col>
          
          {/* 3. Total Balance */}
          <Grid.Col span={{ base: 12, md: 3 }}>
            <Card shadow="sm" radius="md" withBorder p="md">
               <Stack gap={0}>
                 <Text size="xs" c="dimmed" fw={700} tt="uppercase">Total Balance</Text>
                 <Text size="xl" fw={700} c="red">₹{formatMoney(summary.totalBalance)}</Text>
               </Stack>
            </Card>
          </Grid.Col>
        
        </Grid>

        {/* Table: Sorted by Date Descending */}
        <Card shadow="sm"  withBorder p={0} mt="md">
          <Box p="md" bg="gray.0" style={{ borderBottom: '1px solid #dee2e6' }}>
            <Group justify="space-between">
              <Title order={5}>Invoices (sorted by Date)</Title>
            </Group>
          </Box>
          {visibleInvoices.length > 0 ? (
            <>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Invoice</Table.Th>
                  <Table.Th>Invoice Date</Table.Th>
                  <Table.Th>Total Amount (₹)</Table.Th>
                  <Table.Th>Amount Paid (₹)</Table.Th>
                  <Table.Th>Balance (₹)</Table.Th>
                  <Table.Th>Status</Table.Th>
                  <Table.Th>Projects</Table.Th>
                  {/* Action column removed */}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {visibleInvoices.map((invoice) => (
                  <Table.Tr key={invoice.id}>
                    <Table.Td>
                        <Link
                          to={`/admin-invoice/${encodeURIComponent(invoice.id || "")}`}
                        style={{ color: "#1c7ed6", textDecoration: "none", cursor: "pointer" }}
                      >
                        {invoice.invoiceNumber || "-"}
                      </Link>
                    </Table.Td>
                    <Table.Td>{formatDateToLong(invoice.invoiceDate)}</Table.Td>
                    <Table.Td>₹{formatMoney(invoice.totalAmount)}</Table.Td>
                    <Table.Td>₹{formatMoney(invoice.amountPaidByClient)}</Table.Td>
                    <Table.Td>₹{formatMoney(invoice.balance)}</Table.Td>
                    <Table.Td>
                      <Badge
                        color={
                          invoice.status === "Paid"
                          ? "#20c997"
                          : invoice.status === "Under process"
                          ? "#228be6"
                          : invoice.status === "Cancelled"
                          ? "#fa5252"
                          : "#FFBF00"
                        }
                      >
                        {invoice.status || "-"}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      {Array.isArray(invoice.project) ? (
                        <Group gap="xs">
                          {invoice.project.map((proj) => (
                            <Badge key={String(proj)} color="blue" variant="light">
                              {proj}
                            </Badge>
                          ))}
                        </Group>
                      ) : (
                        <Text size="sm">{invoice.project || "-"}</Text>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Group justify="center" mt="md" pb="md">
              <Pagination total={totalPages} value={activePage} onChange={setPage} />
            </Group>
            </>
          ) : (
            <Text ta="center" py="xl" c="dimmed">
              No invoices found.
            </Text>
          )}
        </Card>
      </Stack>
    </Container>
  );
}