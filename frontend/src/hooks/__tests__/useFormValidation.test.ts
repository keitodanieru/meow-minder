import { renderHook, act } from '@testing-library/react';
import { useFormValidation } from '../useFormValidation';
import { ValidationResult } from '../../utils/validation';

describe('useFormValidation', () => {
  const mockValidate = jest.fn((values: any): ValidationResult => {
    const errors = [];
    if (!values.name) {
      errors.push({ field: 'name', message: 'Name is required' });
    }
    if (!values.email) {
      errors.push({ field: 'email', message: 'Email is required' });
    }
    return {
      isValid: errors.length === 0,
      errors
    };
  });

  const initialValues = {
    name: '',
    email: ''
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should initialize with initial values', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate
      })
    );

    expect(result.current.values).toEqual(initialValues);
    expect(result.current.isValid).toBe(true);
    expect(result.current.isDirty).toBe(false);
  });

  it('should update field value', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnChange: false
      })
    );

    act(() => {
      result.current.setFieldValue('name', 'John');
    });

    expect(result.current.values.name).toBe('John');
    expect(result.current.isDirty).toBe(true);
  });

  it('should mark field as touched', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnBlur: false
      })
    );

    act(() => {
      result.current.setFieldTouched('name', true);
    });

    expect(result.current.errors.name.touched).toBe(true);
  });

  it('should validate on change when enabled', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnChange: true,
        debounceMs: 100
      })
    );

    act(() => {
      result.current.setFieldValue('name', 'John');
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(mockValidate).toHaveBeenCalled();
  });

  it('should validate on blur when enabled', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnBlur: true
      })
    );

    act(() => {
      result.current.setFieldTouched('name', true);
    });

    expect(mockValidate).toHaveBeenCalled();
  });

  it('should show errors only for touched fields', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnBlur: true
      })
    );

    // Field not touched yet
    expect(result.current.getFieldError('name')).toBeUndefined();

    // Touch field and trigger validation
    act(() => {
      result.current.setFieldTouched('name', true);
    });

    // Now error should be visible
    expect(result.current.getFieldError('name')).toBe('Name is required');
  });

  it('should handle form submission', async () => {
    const onSubmit = jest.fn();
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues: { name: 'John', email: 'john@example.com' },
        validate: mockValidate
      })
    );

    await act(async () => {
      await result.current.handleSubmit(onSubmit)();
    });

    expect(onSubmit).toHaveBeenCalledWith({ name: 'John', email: 'john@example.com' });
  });

  it('should not submit if form is invalid', async () => {
    const onSubmit = jest.fn();
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate
      })
    );

    await act(async () => {
      await result.current.handleSubmit(onSubmit)();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(result.current.hasErrors).toBe(true);
  });

  it('should mark all fields as touched on submit', async () => {
    const onSubmit = jest.fn();
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate
      })
    );

    await act(async () => {
      await result.current.handleSubmit(onSubmit)();
    });

    expect(result.current.errors.name.touched).toBe(true);
    expect(result.current.errors.email.touched).toBe(true);
  });

  it('should reset form to initial values', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate
      })
    );

    act(() => {
      result.current.setFieldValue('name', 'John');
      result.current.setFieldTouched('name', true);
    });

    expect(result.current.values.name).toBe('John');
    expect(result.current.isDirty).toBe(true);

    act(() => {
      result.current.resetForm();
    });

    expect(result.current.values.name).toBe('');
    expect(result.current.isDirty).toBe(false);
    expect(result.current.errors.name.touched).toBe(false);
  });

  it('should set multiple values at once', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnChange: false
      })
    );

    act(() => {
      result.current.setValues({ name: 'John', email: 'john@example.com' });
    });

    expect(result.current.values.name).toBe('John');
    expect(result.current.values.email).toBe('john@example.com');
    expect(result.current.isDirty).toBe(true);
  });

  it('should provide field props for easy integration', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnChange: false
      })
    );

    const fieldProps = result.current.getFieldProps('name');

    expect(fieldProps.value).toBe('');
    expect(typeof fieldProps.onChange).toBe('function');
    expect(typeof fieldProps.onBlur).toBe('function');
  });

  it('should debounce validation', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate,
        validateOnChange: true,
        debounceMs: 300
      })
    );

    act(() => {
      result.current.setFieldValue('name', 'J');
    });

    expect(mockValidate).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(150);
    });

    expect(mockValidate).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(150);
    });

    expect(mockValidate).toHaveBeenCalled();
  });

  it('should set submitting state', () => {
    const { result } = renderHook(() =>
      useFormValidation({
        initialValues,
        validate: mockValidate
      })
    );

    expect(result.current.isSubmitting).toBe(false);

    act(() => {
      result.current.setSubmitting(true);
    });

    expect(result.current.isSubmitting).toBe(true);
  });
});
