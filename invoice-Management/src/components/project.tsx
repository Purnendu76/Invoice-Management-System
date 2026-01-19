import { useEffect, useState, useMemo } from "react";
import {
  Stack,
  Title,
  Text,
  Table,
  Group,
  Badge,
  Loader,
  Button,
  TextInput,
} from "@mantine/core";
import { IconSearch, IconArrowLeft } from "@tabler/icons-react";
import axios from "axios";
import Cookies from "js-cookie";
import { useParams, Link, useSearchParams } from "react-router-dom";
import type { Invoice } from "@/interface/Invoice";
import { notifyError } from "../lib/utils/notify";
import DashboardFilters from "./DashboardFilters"; 

// Utility function to format date as '12 April 2025'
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
const formatMoney = (val: number | string | null | undefined): string => {
  const n = Number(val ?? 0);
  if (isNaN(n) || n <= 0) return "0.00";
  return n.toFixed(2);
};

export function Project() {
  const { projectName } = useParams<{ projectName: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  // Query Params
  const projectParam = searchParams.get("project") || decodeURIComponent(projectName || "all");
  const stateParam = searchParams.get("state") || "all";
  const financialYearParam = searchParams.get("financialYear") || "all";
  const statusParam = searchParams.get("status");
  const dateRangeParam = searchParams.get("dateRange");

  // State
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [search, setSearch] = useState("");

  // Filters
  const [project, setProject] = useState(projectParam);
  const [state, setState] = useState(stateParam);
  const [financialYear, setFinancialYear] = useState(financialYearParam);
  const [statusFilter, setStatusFilter] = useState<string[]>(statusParam ? [statusParam] : ['all']);
  
  const initialDateRange: [Date | null, Date | null] = useMemo(() => {
    if (dateRangeParam) {
      const parts = dateRangeParam.split(",");
      if (parts.length === 2) {
        return [new Date(parts[0]), new Date(parts[1])];
      }
    }
    return [null, null];
  }, [dateRangeParam]);
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>(initialDateRange);
  
  // Bill Category State
  const billCategoryParam = searchParams.get("billCategory") || "";
  const [billCategory, setBillCategory] = useState(billCategoryParam);
  const billCategoryOptions = ['', 'Service', 'Supply', 'ROW', 'AMC', 'Restoration Service', 'Restoration Supply', 'Restoration Row', 'Spares', 'Training'];


  // Sync Project Param if URL param changes (e.g. navigation)
  useEffect(() => {
      if(projectName) {
          const decoded = decodeURIComponent(projectName);
          if (decoded !== 'all') {
             // Only set if not 'all' to avoid overriding explicit 'all' selection if logic permits? 
             // Actually, if we are at /project/Foo, we expect Foo. 
             // I'll sync state.
             setProject(decoded);
          }
      }
  }, [projectName]);


  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const token = Cookies.get("token");
      const res = await axios.get("/api/v1/invoices", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const normalized: Invoice[] = (res.data || []).map((inv: Invoice) => ({
        ...inv,
        invoiceDate: inv.invoiceDate ? new Date(inv.invoiceDate) : null,
        submissionDate: inv.submissionDate ? new Date(inv.submissionDate) : null,
        paymentDate: inv.paymentDate ? new Date(inv.paymentDate) : null,
      }));

      // Store ALL invoices to allow filtering
      setInvoices(normalized);
    } catch (error) {
      console.error("Error fetching project invoices:", error);
      notifyError("Failed to fetch invoices for this project.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  // Update URL Params
  useEffect(() => {
      const params = new URLSearchParams();
      if (project !== 'All Projects' && project !== 'all') params.set("project", project);
      if (state !== 'All States' && state !== 'all') params.set("state", state);
      if (statusFilter.length > 0 && statusFilter[0] !== 'all') params.set("status", statusFilter[0]);
      if (financialYear !== 'all') params.set("financialYear", financialYear);
      if (dateRange[0] && dateRange[1]) {
          params.set("dateRange", `${dateRange[0].toISOString()},${dateRange[1].toISOString()}`);
      }
      setSearchParams(params);
  }, [project, state, statusFilter, financialYear, dateRange, setSearchParams]);

  const handleClearFilters = () => {
    setProject('All Projects');
    setState('All States');
    setFinancialYear('all');
    setStatusFilter(['all']);
    setDateRange([null, null]);
    setBillCategory('');
    setSearch('');
  };


  // Derived Options
  // Derived Options
  const projectOptions = useMemo(() => {
    const uniqueProjects = Array.from(new Set(invoices.flatMap(inv => Array.isArray(inv.project) ? inv.project : inv.project ? [inv.project] : []).filter(Boolean)));
    return ['All Projects', ...uniqueProjects] as string[];
  }, [invoices]);

  const stateOptions = useMemo(() => {
    const uniqueStates = Array.from(new Set(invoices.map(inv => inv.state).filter(Boolean)));
    return ['All States', ...uniqueStates];
  }, [invoices]);

  const statusOptionsList = [
    { value: 'all', label: 'All Statuses' },
    { value: "Paid", label: "Paid" },
    { value: "Under process", label: "Under Process" },
    { value: "Credit Note Issued", label: "Credit Note Issued" },
    { value: "Cancelled", label: "Cancelled" },
  ];

  const financialYearOptions = useMemo(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const options: any[] = [{ value: 'all', label: 'Select Financial Year', range: null }];
      const currentYear = 2025;
      for (let i = 0; i < 5; i++) {
        const start = currentYear - i;
        const end = start + 1;
        const fyStart = new Date(`${start}-04-01`);
        const fyEnd = new Date(`${end}-03-31`);
        fyEnd.setHours(23, 59, 59, 999);
        options.push({ value: `${start}-${end}`, label: `FY ${start}-${String(end).slice(-2)}`, range: [fyStart, fyEnd] });
      }
      return options;
  }, []);

  const isFilterActive = useMemo(() => {
    return (
        (project !== 'All Projects' && project !== 'all') ||
        (state !== 'All States' && state !== 'all') ||
        financialYear !== 'all' ||
        billCategory !== '' ||
        (statusFilter.length > 0 && statusFilter[0] !== 'all') ||
        (dateRange[0] !== null)
    );
  }, [project, state, financialYear, statusFilter, dateRange, billCategory]);


  // Fetch all invoices
  useEffect(() => {
    const fetchInvoices = async () => {
      try {
        const token = Cookies.get("token");
        const res = await axios.get("/api/v1/invoices", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const normalized: Invoice[] = (res.data || []).map((inv: Invoice) => ({
          ...inv,
          invoiceDate: inv.invoiceDate ? new Date(inv.invoiceDate) : null,
          submissionDate: inv.submissionDate ? new Date(inv.submissionDate) : null,
          paymentDate: inv.paymentDate ? new Date(inv.paymentDate) : null,
        }));
        setInvoices(normalized);
      } catch (error) {
        console.error("Error fetching project invoices:", error);
        notifyError("Failed to fetch invoices for this project.");
      } finally {
        setLoading(false);
      }
    };
    fetchInvoices();
  }, []);

  // Filtering Logic
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Project filter
      if (project && project !== 'all' && project !== 'All Projects') {
         if (Array.isArray(inv.project)) {
             if (!inv.project.some((p: any) => p === project)) return false;
         } else {
             if (inv.project !== project) return false;
         }
      }
      
      // State filter
      if (state && state !== 'all' && state !== 'All States' && inv.state !== state) return false;
      
      // Bill Category Filter
      if (billCategory && inv.mybillCategory !== billCategory) return false;

      // Status filter
      if (statusFilter && statusFilter.length > 0 && statusFilter[0] !== 'all') {
          if (!statusFilter.includes(inv.status)) return false;
      }

       // Financial Year Filter
       if (financialYear !== 'all') {
        const fy = financialYearOptions.find(opt => opt.value === financialYear);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (fy && (fy as any).range) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const range = (fy as any).range as Date[];
          const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
          if (!invDate || isNaN(invDate)) return false;
          if (invDate < range[0].getTime() || invDate > range[1].getTime()) return false;
        }
      }

      // Date Range Filter
      if (dateRange[0] && dateRange[1]) {
        const invDate = inv.invoiceDate ? new Date(inv.invoiceDate).getTime() : null;
        if (!invDate || isNaN(invDate)) return false;
        const start = new Date(dateRange[0]);
        start.setHours(0,0,0,0);
        const end = new Date(dateRange[1]);
        end.setHours(23,59,59,999);
        if (invDate < start.getTime() || invDate > end.getTime()) return false;
      }

      // Search
      if (search) {
         const matchesSearch =
            (inv.invoiceNumber || "").toLowerCase().includes(search.toLowerCase()) ||
            (inv.status || "").toLowerCase().includes(search.toLowerCase());
         if (!matchesSearch) return false;
      }
      return true;
    });
  }, [invoices, project, state, statusFilter, financialYear, dateRange, financialYearOptions, billCategory, search]);


  const titleProject = (project !== 'all' && project !== 'All Projects') ? project : 'All Projects';

  return (
    <Stack>
      <Group justify="space-between" mb="sm">
        <Stack gap={0}>
          <Title order={2}>Project: {titleProject}</Title>
          <Text c="dimmed" size="sm">
            Showing invoices for {titleProject === 'All Projects' ? 'all projects' : 'this project'}.
          </Text>
        </Stack>

        <Button
          component={Link}
          to="/dashboard-2"
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
        >
          Back to Dashboard
        </Button>
      </Group>

      {/* Filters */}
      <Group gap="sm" mb="md">
        <TextInput
          placeholder="Search invoices..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          style={{ width: "220px" }}
        />
        <DashboardFilters
              project={project}
              setProject={setProject}
              projectOptions={projectOptions}
              state={state}
              setState={setState}
              stateOptions={stateOptions}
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
              billCategory={billCategory}
              setBillCategory={setBillCategory}
              billCategoryOptions={billCategoryOptions}
        />
      </Group>

      {loading ? (
        <Loader mt="lg" />
      ) : filteredInvoices.length === 0 ? (
        <Text ta="center" mt="lg" c="dimmed">
          No invoices found for this project.
        </Text>
      ) : (
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Invoice</Table.Th>
              <Table.Th>Invoice Date</Table.Th>
              <Table.Th>Total Amount (₹)</Table.Th>
              <Table.Th>Amount Paid (₹)</Table.Th>
              <Table.Th>Balance (₹)</Table.Th>
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {filteredInvoices.map((invoice) => (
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
                <Table.Td>
                  ₹{formatMoney(invoice.amountPaidByClient)}
                </Table.Td>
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
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
